-- Phase 4: Server-Side Game Engine RPCs (Role Assignment, Word Selection, Phase Transitions)

-- Internal helper: Pick random word & assign spies for a round
CREATE OR REPLACE FUNCTION public._create_round_with_roles(
  p_session_id uuid,
  p_round_number int
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_cat_id uuid;
  v_cat_en text;
  v_cat_ar text;
  v_word_en text;
  v_word_ar text;
  v_has_random boolean := false;
  v_custom_count int := 0;
  v_round_id uuid;
  v_prev_round_id uuid;
  v_spies_needed int;
  v_player_ids uuid[];
  v_non_prev_spies uuid[];
  v_selected_spies uuid[] := '{}';
  v_pid uuid;
BEGIN
  SELECT r.*
  INTO v_room
  FROM public.game_sessions gs
  JOIN public.rooms r ON r.id = gs.room_id
  WHERE gs.id = p_session_id;

  IF v_room.id IS NULL THEN
    RAISE EXCEPTION 'Game session not found';
  END IF;

  -- Check if 'Random' category is among selected_category_ids
  SELECT EXISTS (
    SELECT 1
    FROM public.categories c
    WHERE c.id = ANY(v_room.selected_category_ids)
      AND c.is_random = true
  ) INTO v_has_random;

  -- Pick a random word from custom_words (20% chance if custom words exist) or DB words
  v_custom_count := COALESCE(jsonb_array_length(v_room.custom_words), 0);

  IF v_custom_count > 0 AND (random() < 0.25 OR array_length(v_room.selected_category_ids, 1) IS NULL) THEN
    SELECT
      NULL,
      'Custom',
      'كلمات مخصصة',
      elem->>'word_en',
      COALESCE(NULLIF(elem->>'word_ar', ''), elem->>'word_en')
    INTO v_cat_id, v_cat_en, v_cat_ar, v_word_en, v_word_ar
    FROM jsonb_array_elements(v_room.custom_words) AS elem
    ORDER BY random()
    LIMIT 1;
  END IF;

  -- Otherwise pick from Supabase words table
  IF v_word_en IS NULL THEN
    IF v_has_random OR array_length(v_room.selected_category_ids, 1) IS NULL THEN
      SELECT c.id, c.name_en, c.name_ar, w.word_en, w.word_ar
      INTO v_cat_id, v_cat_en, v_cat_ar, v_word_en, v_word_ar
      FROM public.words w
      JOIN public.categories c ON c.id = w.category_id
      WHERE w.is_active = true AND c.is_active = true AND c.is_random = false
      ORDER BY random()
      LIMIT 1;
    ELSE
      SELECT c.id, c.name_en, c.name_ar, w.word_en, w.word_ar
      INTO v_cat_id, v_cat_en, v_cat_ar, v_word_en, v_word_ar
      FROM public.words w
      JOIN public.categories c ON c.id = w.category_id
      WHERE w.is_active = true
        AND c.is_active = true
        AND c.id = ANY(v_room.selected_category_ids)
      ORDER BY random()
      LIMIT 1;
    END IF;
  END IF;

  IF v_word_en IS NULL THEN
    RAISE EXCEPTION 'No active words available for selected categories';
  END IF;

  -- Insert game_rounds row
  INSERT INTO public.game_rounds (
    session_id,
    round_number,
    category_id,
    category_name_en,
    category_name_ar,
    secret_word_en,
    secret_word_ar
  )
  VALUES (
    p_session_id,
    p_round_number,
    v_cat_id,
    v_cat_en,
    v_cat_ar,
    v_word_en,
    v_word_ar
  )
  RETURNING id INTO v_round_id;

  -- Gather all room players
  SELECT array_agg(rp.player_id ORDER BY rp.joined_at)
  INTO v_player_ids
  FROM public.room_players rp
  WHERE rp.room_id = v_room.id;

  v_spies_needed := LEAST(v_room.spies_count, GREATEST(1, array_length(v_player_ids, 1) - 1));

  -- Find previous round spies to avoid consecutive spy selection when possible
  SELECT gr.id
  INTO v_prev_round_id
  FROM public.game_rounds gr
  WHERE gr.session_id = p_session_id
    AND gr.round_number = p_round_number - 1
  LIMIT 1;

  IF v_prev_round_id IS NOT NULL THEN
    SELECT array_agg(pid)
    INTO v_non_prev_spies
    FROM unnest(v_player_ids) AS pid
    WHERE pid NOT IN (
      SELECT pr.player_id
      FROM public.player_roles pr
      WHERE pr.round_id = v_prev_round_id AND pr.is_spy = true
    );
  ELSE
    v_non_prev_spies := v_player_ids;
  END IF;

  -- Pick spies from non-previous spies first if enough candidates exist
  IF COALESCE(array_length(v_non_prev_spies, 1), 0) >= v_spies_needed THEN
    SELECT array_agg(pid)
    INTO v_selected_spies
    FROM (
      SELECT pid
      FROM unnest(v_non_prev_spies) AS pid
      ORDER BY random()
      LIMIT v_spies_needed
    ) s;
  ELSE
    SELECT array_agg(pid)
    INTO v_selected_spies
    FROM (
      SELECT pid
      FROM unnest(v_player_ids) AS pid
      ORDER BY random()
      LIMIT v_spies_needed
    ) s;
  END IF;

  -- Assign roles to all players
  FOREACH v_pid IN ARRAY v_player_ids LOOP
    INSERT INTO public.player_roles (round_id, player_id, is_spy)
    VALUES (v_round_id, v_pid, v_pid = ANY(v_selected_spies));
  END LOOP;

  RETURN v_round_id;
END;
$$;

-- 1. Start Game (Host only)
CREATE OR REPLACE FUNCTION public.start_game(p_room_id uuid)
RETURNS public.game_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_player_count int;
  v_first_player_id uuid;
  v_session public.game_sessions%ROWTYPE;
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;

  IF v_room.id IS NULL THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF v_room.host_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the host can start the game';
  END IF;

  IF v_room.status <> 'WAITING' THEN
    RAISE EXCEPTION 'Game has already started';
  END IF;

  SELECT count(*), (array_agg(player_id ORDER BY joined_at))[1]
  INTO v_player_count, v_first_player_id
  FROM public.room_players
  WHERE room_id = p_room_id;

  IF v_player_count < v_room.min_players THEN
    RAISE EXCEPTION 'Not enough players to start';
  END IF;

  UPDATE public.rooms
  SET status = 'IN_GAME'
  WHERE id = p_room_id;

  INSERT INTO public.game_sessions (
    room_id,
    current_round,
    total_rounds,
    phase,
    current_turn_player_id,
    phase_ends_at
  )
  VALUES (
    p_room_id,
    1,
    v_room.rounds_count,
    'WORD_REVEAL',
    v_first_player_id,
    now() + interval '15 seconds'
  )
  RETURNING * INTO v_session;

  PERFORM public._create_round_with_roles(v_session.id, 1);

  RETURN v_session;
END;
$$;

-- 2. Advance Game Phase (Host only, validated transitions)
CREATE OR REPLACE FUNCTION public.advance_game_phase(
  p_session_id uuid,
  p_next_phase text
)
RETURNS public.game_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.game_sessions%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_first_player_id uuid;
  v_next_ends_at timestamptz;
BEGIN
  SELECT * INTO v_session FROM public.game_sessions WHERE id = p_session_id;
  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Session not found';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = v_session.room_id;
  IF v_room.host_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the host can advance the game phase';
  END IF;

  -- Validate allowed state transitions
  IF v_session.phase = 'WORD_REVEAL' AND p_next_phase = 'PLAYING' THEN
    SELECT player_id INTO v_first_player_id
    FROM public.room_players
    WHERE room_id = v_room.id
    ORDER BY joined_at
    LIMIT 1;

    v_next_ends_at := now() + make_interval(secs => v_room.turn_duration_sec);

    UPDATE public.game_sessions
    SET phase = 'PLAYING',
        current_turn_player_id = v_first_player_id,
        phase_ends_at = v_next_ends_at
    WHERE id = p_session_id
    RETURNING * INTO v_session;

  ELSIF v_session.phase = 'PLAYING' AND p_next_phase = 'VOTING' THEN
    v_next_ends_at := now() + make_interval(secs => v_room.voting_duration_sec);

    UPDATE public.game_sessions
    SET phase = 'VOTING',
        current_turn_player_id = NULL,
        phase_ends_at = v_next_ends_at
    WHERE id = p_session_id
    RETURNING * INTO v_session;

  ELSIF v_session.phase = 'VOTING' AND p_next_phase = 'RESULTS' THEN
    UPDATE public.game_sessions
    SET phase = 'RESULTS',
        phase_ends_at = NULL
    WHERE id = p_session_id
    RETURNING * INTO v_session;

  ELSIF v_session.phase = 'RESULTS' AND p_next_phase = 'NEXT_ROUND' THEN
    IF v_session.current_round < v_session.total_rounds THEN
      PERFORM public._create_round_with_roles(p_session_id, v_session.current_round + 1);

      UPDATE public.game_sessions
      SET current_round = v_session.current_round + 1,
          phase = 'WORD_REVEAL',
          phase_ends_at = now() + interval '15 seconds'
      WHERE id = p_session_id
      RETURNING * INTO v_session;
    ELSE
      UPDATE public.game_sessions
      SET phase = 'FINISHED',
          phase_ends_at = NULL
      WHERE id = p_session_id
      RETURNING * INTO v_session;

      UPDATE public.rooms
      SET status = 'FINISHED'
      WHERE id = v_room.id;
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid phase transition from % to %', v_session.phase, p_next_phase;
  END IF;

  RETURN v_session;
END;
$$;

-- 3. Advance Turn during PLAYING phase (Host or current turn player)
CREATE OR REPLACE FUNCTION public.advance_turn(p_session_id uuid)
RETURNS public.game_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.game_sessions%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_player_ids uuid[];
  v_curr_idx int;
  v_next_player_id uuid;
BEGIN
  SELECT * INTO v_session FROM public.game_sessions WHERE id = p_session_id;
  IF v_session.id IS NULL OR v_session.phase <> 'PLAYING' THEN
    RAISE EXCEPTION 'Game is not in PLAYING phase';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = v_session.room_id;

  IF auth.uid() <> v_room.host_id AND auth.uid() <> v_session.current_turn_player_id THEN
    RAISE EXCEPTION 'Only the host or current player can end this turn';
  END IF;

  SELECT array_agg(player_id ORDER BY joined_at)
  INTO v_player_ids
  FROM public.room_players
  WHERE room_id = v_room.id;

  v_curr_idx := array_position(v_player_ids, v_session.current_turn_player_id);
  IF v_curr_idx IS NULL OR v_curr_idx >= array_length(v_player_ids, 1) THEN
    v_next_player_id := v_player_ids[1];
  ELSE
    v_next_player_id := v_player_ids[v_curr_idx + 1];
  END IF;

  UPDATE public.game_sessions
  SET current_turn_player_id = v_next_player_id,
      phase_ends_at = now() + make_interval(secs => v_room.turn_duration_sec)
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;
