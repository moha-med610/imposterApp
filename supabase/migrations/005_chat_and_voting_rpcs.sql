-- Phase 5: Voting Status RPC (exposes only who voted, never who they voted for) & System Messages

CREATE OR REPLACE FUNCTION public.get_voting_status(p_round_id uuid)
RETURNS TABLE (
  voter_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room_id uuid;
BEGIN
  SELECT gs.room_id
  INTO v_room_id
  FROM public.game_rounds gr
  JOIN public.game_sessions gs ON gs.id = gr.session_id
  WHERE gr.id = p_round_id;

  IF v_room_id IS NULL OR NOT public.is_room_member(v_room_id) THEN
    RAISE EXCEPTION 'Unauthorized access to voting status';
  END IF;

  RETURN QUERY
  SELECT v.voter_id
  FROM public.votes v
  WHERE v.round_id = p_round_id;
END;
$$;
