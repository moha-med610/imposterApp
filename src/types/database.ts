export type RoomStatus = 'WAITING' | 'IN_GAME' | 'FINISHED';

export type GamePhase =
  | 'WAITING'
  | 'ROLE_ASSIGNMENT'
  | 'WORD_REVEAL'
  | 'PLAYING'
  | 'VOTING'
  | 'RESULTS'
  | 'NEXT_ROUND'
  | 'FINISHED';

export interface Category {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  icon: string;
  color_start: string;
  color_end: string;
  is_random: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Word {
  id: string;
  category_id: string;
  word_en: string;
  word_ar: string;
  is_active: boolean;
  created_at: string;
}

export interface CustomWord {
  word_en: string;
  word_ar?: string;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  host_id: string;
  status: RoomStatus;
  max_players: number;
  min_players: number;
  rounds_count: number;
  turn_duration_sec: number;
  voting_duration_sec: number;
  spies_count: number;
  allow_late_join: boolean;
  selected_category_ids: string[];
  custom_words: CustomWord[];
  created_at: string;
  updated_at: string;
}

export interface RoomPlayer {
  id: string;
  room_id: string;
  player_id: string;
  is_host: boolean;
  is_connected: boolean;
  joined_at: string;
}

export interface GameSession {
  id: string;
  room_id: string;
  current_round: number;
  total_rounds: number;
  phase: GamePhase;
  current_turn_player_id: string | null;
  phase_ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GameRound {
  id: string;
  session_id: string;
  round_number: number;
  category_id: string | null;
  category_name_en: string;
  category_name_ar: string;
  spy_guessed_word: string | null;
  spy_guess_correct: boolean | null;
  winner_side: 'PLAYERS' | 'SPY' | null;
  created_at: string;
}

export interface RoundAssignment {
  round_id: string;
  is_spy: boolean;
  category_name_en: string;
  category_name_ar: string;
  secret_word_en: string | null;
  secret_word_ar: string | null;
}

export interface Message {
  id: string;
  room_id: string;
  round_id: string | null;
  sender_id: string | null;
  message_type: 'chat' | 'clue' | 'system';
  content: string;
  created_at: string;
}

export interface Vote {
  id: string;
  round_id: string;
  voter_id: string;
  suspected_player_id: string;
  created_at: string;
}

export interface Score {
  id: string;
  session_id: string;
  round_id: string;
  player_id: string;
  points: number;
  reason: string;
  created_at: string;
}
