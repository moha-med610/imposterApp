import { supabase } from './client';

export interface SpyIdentity {
  player_id: string;
  username: string;
  avatar_url: string | null;
}

export interface VoteTally {
  player_id: string;
  username: string;
  avatar_url: string | null;
  vote_count: number;
}

export interface RoundResults {
  round_id: string;
  category_name_en: string;
  category_name_ar: string;
  secret_word_en: string;
  secret_word_ar: string;
  spy_guessed_word: string | null;
  spy_guess_correct: boolean | null;
  winner_side: 'PLAYERS' | 'SPY' | null;
  spies: SpyIdentity[];
  vote_tallies: VoteTally[];
}

export interface LeaderboardEntry {
  player_id: string;
  username: string;
  avatar_url: string | null;
  total_points: number;
}

export const resultsService = {
  async getRoundResults(roundId: string): Promise<RoundResults> {
    const { data, error } = await supabase.rpc('get_round_results', {
      p_round_id: roundId,
    });

    if (error) throw error;
    return data as RoundResults;
  },

  async submitSpyGuess(roundId: string, guess: string): Promise<boolean> {
    const trimmed = guess.trim();
    if (!trimmed) {
      throw new Error('Guess cannot be empty');
    }

    const { data, error } = await supabase.rpc('submit_spy_guess', {
      p_round_id: roundId,
      p_guess: trimmed,
    });

    if (error) throw error;
    return Boolean(data);
  },

  async getLeaderboard(sessionId: string): Promise<LeaderboardEntry[]> {
    const { data, error } = await supabase.rpc('get_session_leaderboard', {
      p_session_id: sessionId,
    });

    if (error) throw error;
    return (data ?? []) as LeaderboardEntry[];
  },
};
