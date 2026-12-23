-- Phase 2: Row Level Security (RLS), Column Protection & Secure RPCs

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;

-- Helper: Check if current user is a member of a room
CREATE OR REPLACE FUNCTION public.is_room_member(p_room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.room_players rp
    WHERE rp.room_id = p_room_id
      AND rp.player_id = auth.uid()
  );
$$;

-- Helper: Check if current user is the host of a room
CREATE OR REPLACE FUNCTION public.is_room_host(p_room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.rooms r
    WHERE r.id = p_room_id
      AND r.host_id = auth.uid()
  );
$$;

-- 1. Profiles Policies
CREATE POLICY "Profiles are viewable by authenticated users"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. Categories & Words Policies
CREATE POLICY "Active categories are viewable by authenticated users"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "Active words are viewable by authenticated users"
  ON public.words FOR SELECT
  TO authenticated
  USING (is_active = true);

-- 3. Rooms Policies
CREATE POLICY "Rooms are viewable by authenticated users"
  ON public.rooms FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create rooms as host"
  ON public.rooms FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = host_id);

CREATE POLICY "Only host can update room settings"
  ON public.rooms FOR UPDATE
  TO authenticated
  USING (auth.uid() = host_id)
  WITH CHECK (auth.uid() = host_id);

CREATE POLICY "Only host can delete room"
  ON public.rooms FOR DELETE
  TO authenticated
  USING (auth.uid() = host_id);

-- 4. Room Players Policies
CREATE POLICY "Room members can view players in their room"
  ON public.room_players FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id) OR auth.uid() = player_id);

CREATE POLICY "Players can join a room as themselves"
  ON public.room_players FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = player_id);

CREATE POLICY "Players can update their own connection status"
  ON public.room_players FOR UPDATE
  TO authenticated
  USING (auth.uid() = player_id)
  WITH CHECK (auth.uid() = player_id);

CREATE POLICY "Players can leave or host can remove players"
  ON public.room_players FOR DELETE
  TO authenticated
  USING (auth.uid() = player_id OR public.is_room_host(room_id));

-- 5. Game Sessions Policies
CREATE POLICY "Room members can view game sessions"
  ON public.game_sessions FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id));

-- 6. Game Rounds Policies (STRICT: Never expose secret_word directly via table SELECT)
-- Revoke direct SELECT on secret_word columns from client roles
REVOKE SELECT (secret_word_en, secret_word_ar) ON public.game_rounds FROM anon, authenticated;

CREATE POLICY "Room members can view non-secret round metadata"
  ON public.game_rounds FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.game_sessions gs
      WHERE gs.id = game_rounds.session_id
        AND public.is_room_member(gs.room_id)
    )
  );

-- 7. Player Roles Policies (STRICT: Player can ONLY see their own role until RESULTS/FINISHED)
CREATE POLICY "Players can view their own role or all roles after round ends"
  ON public.player_roles FOR SELECT
  TO authenticated
  USING (
    auth.uid() = player_id
    OR EXISTS (
      SELECT 1
      FROM public.game_rounds gr
      JOIN public.game_sessions gs ON gs.id = gr.session_id
      WHERE gr.id = player_roles.round_id
        AND public.is_room_member(gs.room_id)
        AND gs.phase IN ('RESULTS', 'FINISHED')
    )
  );

-- 8. Messages Policies
CREATE POLICY "Room members can read room messages"
  ON public.messages FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id));

CREATE POLICY "Room members can send chat or clue messages"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_room_member(room_id)
    AND auth.uid() = sender_id
    AND message_type IN ('chat', 'clue')
  );

-- 9. Votes Policies
CREATE POLICY "Players see own vote during voting and all votes in results"
  ON public.votes FOR SELECT
  TO authenticated
  USING (
    auth.uid() = voter_id
    OR EXISTS (
      SELECT 1
      FROM public.game_rounds gr
      JOIN public.game_sessions gs ON gs.id = gr.session_id
      WHERE gr.id = votes.round_id
        AND public.is_room_member(gs.room_id)
        AND gs.phase IN ('RESULTS', 'FINISHED')
    )
  );

CREATE POLICY "Room members can cast one vote during VOTING phase"
  ON public.votes FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = voter_id
    AND voter_id <> suspected_player_id
    AND EXISTS (
      SELECT 1
      FROM public.game_rounds gr
      JOIN public.game_sessions gs ON gs.id = gr.session_id
      WHERE gr.id = votes.round_id
        AND public.is_room_member(gs.room_id)
        AND gs.phase = 'VOTING'
    )
  );

-- 10. Scores Policies
CREATE POLICY "Room members can view session scores"
  ON public.scores FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.game_sessions gs
      WHERE gs.id = scores.session_id
        AND public.is_room_member(gs.room_id)
    )
  );

-- Secure RPC: Deliver private role & secret word (NULL if Spy!)
CREATE OR REPLACE FUNCTION public.get_my_round_assignment(p_round_id uuid)
RETURNS TABLE (
  round_id uuid,
  is_spy boolean,
  category_name_en text,
  category_name_ar text,
  secret_word_en text,
  secret_word_ar text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room_id uuid;
  v_is_spy boolean;
BEGIN
  SELECT gs.room_id
  INTO v_room_id
  FROM public.game_rounds gr
  JOIN public.game_sessions gs ON gs.id = gr.session_id
  WHERE gr.id = p_round_id;

  IF v_room_id IS NULL OR NOT public.is_room_member(v_room_id) THEN
    RAISE EXCEPTION 'Unauthorized round access';
  END IF;

  SELECT pr.is_spy
  INTO v_is_spy
  FROM public.player_roles pr
  WHERE pr.round_id = p_round_id
    AND pr.player_id = auth.uid();

  IF v_is_spy IS NULL THEN
    RAISE EXCEPTION 'Role not assigned for this player';
  END IF;

  RETURN QUERY
  SELECT
    gr.id,
    v_is_spy,
    gr.category_name_en,
    gr.category_name_ar,
    CASE WHEN v_is_spy THEN NULL ELSE gr.secret_word_en END,
    CASE WHEN v_is_spy THEN NULL ELSE gr.secret_word_ar END
  FROM public.game_rounds gr
  WHERE gr.id = p_round_id;
END;
$$;

-- Enable Realtime on public non-secret tables only
ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.room_players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.scores;
