-- Phase 2: Initial PostgreSQL Schema for Spy Party
-- Normalized tables with UUID primary keys, foreign keys, constraints, indexes, and timestamps.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL CHECK (char_length(trim(username)) BETWEEN 3 AND 20),
  avatar_url text DEFAULT 'spy_purple',
  is_guest boolean NOT NULL DEFAULT true,
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ar-EG')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (lower(username));

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_en text NOT NULL,
  name_ar text NOT NULL,
  icon text NOT NULL DEFAULT '🎭',
  color_start text NOT NULL DEFAULT '#8B5CF6',
  color_end text NOT NULL DEFAULT '#3B82F6',
  is_random boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_categories_active_sort
  ON public.categories (is_active, sort_order);

-- 3. Words
CREATE TABLE IF NOT EXISTS public.words (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  word_en text NOT NULL,
  word_ar text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, word_en)
);

CREATE INDEX IF NOT EXISTS idx_words_category_active
  ON public.words (category_id, is_active);

-- 4. Rooms
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code char(6) UNIQUE NOT NULL CHECK (code ~ '^[A-Z0-9]{6}$'),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 40),
  host_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING', 'IN_GAME', 'FINISHED')),
  max_players int NOT NULL DEFAULT 10 CHECK (max_players BETWEEN 3 AND 20),
  min_players int NOT NULL DEFAULT 3 CHECK (min_players BETWEEN 3 AND 20),
  rounds_count int NOT NULL DEFAULT 3 CHECK (rounds_count BETWEEN 1 AND 20),
  turn_duration_sec int NOT NULL DEFAULT 45 CHECK (turn_duration_sec BETWEEN 15 AND 180),
  voting_duration_sec int NOT NULL DEFAULT 45 CHECK (voting_duration_sec BETWEEN 15 AND 180),
  spies_count int NOT NULL DEFAULT 1 CHECK (spies_count BETWEEN 1 AND 3),
  allow_late_join boolean NOT NULL DEFAULT false,
  selected_category_ids uuid[] NOT NULL DEFAULT '{}',
  custom_words jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (min_players <= max_players)
);

CREATE INDEX IF NOT EXISTS idx_rooms_code ON public.rooms (code);
CREATE INDEX IF NOT EXISTS idx_rooms_host ON public.rooms (host_id);

CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Room Players
CREATE TABLE IF NOT EXISTS public.room_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_host boolean NOT NULL DEFAULT false,
  is_connected boolean NOT NULL DEFAULT true,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_room_players_room ON public.room_players (room_id);
CREATE INDEX IF NOT EXISTS idx_room_players_player ON public.room_players (player_id);

-- 6. Game Sessions
CREATE TABLE IF NOT EXISTS public.game_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  current_round int NOT NULL DEFAULT 1,
  total_rounds int NOT NULL DEFAULT 3,
  phase text NOT NULL DEFAULT 'WAITING' CHECK (
    phase IN (
      'WAITING',
      'ROLE_ASSIGNMENT',
      'WORD_REVEAL',
      'PLAYING',
      'VOTING',
      'RESULTS',
      'NEXT_ROUND',
      'FINISHED'
    )
  ),
  current_turn_player_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  phase_ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_room ON public.game_sessions (room_id);

CREATE TRIGGER trg_game_sessions_updated_at
  BEFORE UPDATE ON public.game_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Game Rounds (secret_word columns are protected via RLS/RPC)
CREATE TABLE IF NOT EXISTS public.game_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  round_number int NOT NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  category_name_en text NOT NULL,
  category_name_ar text NOT NULL,
  secret_word_en text NOT NULL,
  secret_word_ar text NOT NULL,
  spy_guessed_word text,
  spy_guess_correct boolean,
  winner_side text CHECK (winner_side IN ('PLAYERS', 'SPY')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, round_number)
);

CREATE INDEX IF NOT EXISTS idx_game_rounds_session ON public.game_rounds (session_id);

-- 8. Player Roles (private per player until RESULTS/FINISHED)
CREATE TABLE IF NOT EXISTS public.player_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.game_rounds(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_spy boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (round_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_player_roles_round_player
  ON public.player_roles (round_id, player_id);

-- 9. Messages (room chat, clues, and system events)
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_id uuid REFERENCES public.game_rounds(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  message_type text NOT NULL DEFAULT 'chat' CHECK (message_type IN ('chat', 'clue', 'system')),
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_room_created
  ON public.messages (room_id, created_at);

-- 10. Votes
CREATE TABLE IF NOT EXISTS public.votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.game_rounds(id) ON DELETE CASCADE,
  voter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  suspected_player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (round_id, voter_id),
  CHECK (voter_id <> suspected_player_id)
);

CREATE INDEX IF NOT EXISTS idx_votes_round ON public.votes (round_id);

-- 11. Scores
CREATE TABLE IF NOT EXISTS public.scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  round_id uuid NOT NULL REFERENCES public.game_rounds(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points int NOT NULL DEFAULT 0,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scores_session_player
  ON public.scores (session_id, player_id);
