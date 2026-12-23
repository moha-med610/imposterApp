-- Phase 6: Round Results, Imposter Reveal, Spy Word Guess & Server-Side Scoring

-- 1. Finalize round votes & award points idempotently when entering RESULTS
CREATE OR REPLACE FUNCTION public.finalize_round_results(p_round_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_round public.game_rounds%ROWTYPE;
  v_session public.game_sessions%ROWTYPE;
  v_top_suspect uuid;
  v_top_votes int;
  v_tie_count int;
  v_spy_caught boolean := false;
  v_spy_ids uuid[];
  v_voter uuid;
  v_spy uuid;
BEGIN
  SELECT * INTO v_round FROM public.game_rounds WHERE id = p_round_id;
  IF v_round.id IS NULL THEN
    RAISE EXCEPTION 'Round not found';
  END IF;

  SELECT * INTO v_session FROM public.game_sessions WHERE id = v_round.session_id;
  IF NOT public.is_room_member(v_session.room_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Idempotency check: if scores already exist for this round's vote outcome, skip
  IF EXISTS (
    SELECT 1 FROM public.scores
    WHERE round_id = p_round_id
      AND reason IN ('CAUGHT_SPY', 'SPY_ESCAPED')
  ) THEN
    RETURN;
  END IF;

  SELECT array_agg(player_id)
  INTO v_spy_ids
  FROM public.player_roles
  WHERE round_id = p_round_id AND is_spy = true;

  -- Count votes per suspect
  SELECT suspected_player_id, count(*)::int
  INTO v_top_suspect, v_top_votes
  FROM public.votes
  WHERE round_id = p_round_id
  GROUP BY suspected_player_id
  ORDER BY count(*) DESC
  LIMIT 1;

  IF v_top_suspect IS NOT NULL THEN
    SELECT count(*)::int
    INTO v_tie_count
    FROM (
      SELECT suspected_player_id
      FROM public.votes
      WHERE round_id = p_round_id
      GROUP BY suspected_player_id
      HAVING count(*) = v_top_votes
    ) t;

    IF v_tie_count = 1 AND v_top_suspect = ANY(v_spy_ids) THEN
      v_spy_caught := true;
    END IF;
  END IF;

  IF v_spy_caught THEN
    -- Award +2 points to each normal player who voted for the Spy
    FOR v_voter IN
      SELECT v.voter_id
      FROM public.votes v
      WHERE v.round_id = p_round_id
        AND v.suspected_player_id = ANY(v_spy_ids)
        AND NOT (v.voter_id = ANY(v_spy_ids))
    LOOP
      INSERT INTO public.scores (session_id, round_id, player_id, points, reason)
      VALUES (v_session.id, p_round_id, v_voter, 2, 'CAUGHT_SPY');
    END LOOP;

    UPDATE public.game_rounds
    SET winner_side = 'PLAYERS'
    WHERE id = p_round_id;
  ELSE
    -- Spy remained unidentified: +2 points to each Spy
    FOREACH v_spy IN ARRAY v_spy_ids LOOP
      INSERT INTO public.scores (session_id, round_id, player_id, points, reason)
      VALUES (v_session.id, p_round_id, v_spy, 2, 'SPY_ESCAPED');
    END LOOP;

    UPDATE public.game_rounds
    SET winner_side = 'SPY'
    WHERE id = p_round_id;
  END IF;
END;
$$;

-- 2. Get full round results (Imposter/Spy names, secret word, vote counts) ONLY in RESULTS/FINISHED
CREATE OR REPLACE FUNCTION public.get_round_results(p_round_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_round public.game_rounds%ROWTYPE;
  v_session public.game_sessions%ROWTYPE;
  v_spies jsonb;
  v_votes jsonb;
BEGIN
  SELECT * INTO v_round FROM public.game_rounds WHERE id = p_round_id;
  IF v_round.id IS NULL THEN
    RAISE EXCEPTION 'Round not found';
  END IF;

  SELECT * INTO v_session FROM public.game_sessions WHERE id = v_round.session_id;
  IF NOT public.is_room_member(v_session.room_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF v_session.phase NOT IN ('RESULTS', 'FINISHED') THEN
    RAISE EXCEPTION 'Results are not available until voting ends';
  END IF;

  -- Ensure scores are finalized
  PERFORM public.finalize_round_results(p_round_id);

  -- Re-read updated round
  SELECT * INTO v_round FROM public.game_rounds WHERE id = p_round_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'player_id', p.id,
    'username', p.username,
    'avatar_url', p.avatar_url
  )), '[]'::jsonb)
  INTO v_spies
  FROM public.player_roles pr
  JOIN public.profiles p ON p.id = pr.player_id
  WHERE pr.round_id = p_round_id AND pr.is_spy = true;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_votes
  FROM (
    SELECT
      p.id AS player_id,
      p.username,
      p.avatar_url,
      count(v.id)::int AS vote_count
    FROM public.votes v
    JOIN public.profiles p ON p.id = v.suspected_player_id
    WHERE v.round_id = p_round_id
    GROUP BY p.id, p.username, p.avatar_url
    ORDER BY vote_count DESC
  ) t;

  RETURN jsonb_build_object(
    'round_id', v_round.id,
    'category_name_en', v_round.category_name_en,
    'category_name_ar', v_round.category_name_ar,
    'secret_word_en', v_round.secret_word_en,
    'secret_word_ar', v_round.secret_word_ar,
    'spy_guessed_word', v_round.spy_guessed_word,
    'spy_guess_correct', v_round.spy_guess_correct,
    'winner_side', v_round.winner_side,
    'spies', v_spies,
    'vote_tallies', v_votes
  );
END;
$$;

-- 3. Spy guesses the secret word during RESULTS (+3 points if correct)
CREATE OR REPLACE FUNCTION public.submit_spy_guess(
  p_round_id uuid,
  p_guess text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_round public.game_rounds%ROWTYPE;
  v_session public.game_sessions%ROWTYPE;
  v_is_spy boolean;
  v_normalized_guess text;
  v_correct boolean := false;
BEGIN
  SELECT * INTO v_round FROM public.game_rounds WHERE id = p_round_id;
  IF v_round.id IS NULL THEN
    RAISE EXCEPTION 'Round not found';
  END IF;

  SELECT * INTO v_session FROM public.game_sessions WHERE id = v_round.session_id;
  IF v_session.phase <> 'RESULTS' THEN
    RAISE EXCEPTION 'Spy guess is only allowed during RESULTS phase';
  END IF;

  SELECT is_spy INTO v_is_spy
  FROM public.player_roles
  WHERE round_id = p_round_id AND player_id = auth.uid();

  IF COALESCE(v_is_spy, false) = false THEN
    RAISE EXCEPTION 'Only the Spy can submit a word guess';
  END IF;

  IF v_round.spy_guessed_word IS NOT NULL THEN
    RAISE EXCEPTION 'Spy has already submitted a guess for this round';
  END IF;

  v_normalized_guess := lower(trim(p_guess));
  IF v_normalized_guess = lower(trim(v_round.secret_word_en))
     OR v_normalized_guess = lower(trim(v_round.secret_word_ar)) THEN
    v_correct := true;
  END IF;

  UPDATE public.game_rounds
  SET spy_guessed_word = trim(p_guess),
      spy_guess_correct = v_correct
  WHERE id = p_round_id;

  IF v_correct THEN
    INSERT INTO public.scores (session_id, round_id, player_id, points, reason)
    VALUES (v_session.id, p_round_id, auth.uid(), 3, 'SPY_GUESSED_WORD');
  END IF;

  RETURN v_correct;
END;
$$;

-- 4. Get Session Leaderboard
CREATE OR REPLACE FUNCTION public.get_session_leaderboard(p_session_id uuid)
RETURNS TABLE (
  player_id uuid,
  username text,
  avatar_url text,
  total_points int
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room_id uuid;
BEGIN
  SELECT room_id INTO v_room_id
  FROM public.game_sessions
  WHERE id = p_session_id;

  IF v_room_id IS NULL OR NOT public.is_room_member(v_room_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    rp.player_id,
    p.username,
    p.avatar_url,
    COALESCE(sum(s.points), 0)::int AS total_points
  FROM public.room_players rp
  JOIN public.profiles p ON p.id = rp.player_id
  LEFT JOIN public.scores s
    ON s.session_id = p_session_id AND s.player_id = rp.player_id
  WHERE rp.room_id = v_room_id
  GROUP BY rp.player_id, p.username, p.avatar_url
  ORDER BY total_points DESC, p.username ASC;
END;
$$;
