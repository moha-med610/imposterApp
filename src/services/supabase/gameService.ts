import { supabase } from './client';
import {
  GamePhase,
  GameRound,
  GameSession,
  RoundAssignment,
} from '@/types/database';

export const gameService = {
  async startGame(roomId: string): Promise<GameSession> {
    const { data, error } = await supabase.rpc('start_game', {
      p_room_id: roomId,
    });

    if (error) throw error;
    return data as GameSession;
  },

  async fetchActiveSession(roomId: string): Promise<GameSession | null> {
    const { data, error } = await supabase
      .from('game_sessions')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data as GameSession | null;
  },

  async fetchRoundByNumber(
    sessionId: string,
    roundNumber: number
  ): Promise<GameRound | null> {
    const { data, error } = await supabase
      .from('game_rounds')
      .select(
        'id, session_id, round_number, category_id, category_name_en, category_name_ar, spy_guessed_word, spy_guess_correct, winner_side, created_at'
      )
      .eq('session_id', sessionId)
      .eq('round_number', roundNumber)
      .maybeSingle();

    if (error) throw error;
    return data as GameRound | null;
  },

  async getMyRoundAssignment(roundId: string): Promise<RoundAssignment> {
    const { data, error } = await supabase.rpc('get_my_round_assignment', {
      p_round_id: roundId,
    });

    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new Error('Role assignment not found');
    }
    return row as RoundAssignment;
  },

  async advancePhase(
    sessionId: string,
    nextPhase: GamePhase
  ): Promise<GameSession> {
    const { data, error } = await supabase.rpc('advance_game_phase', {
      p_session_id: sessionId,
      p_next_phase: nextPhase,
    });

    if (error) throw error;
    return data as GameSession;
  },

  async advanceTurn(sessionId: string): Promise<GameSession> {
    const { data, error } = await supabase.rpc('advance_turn', {
      p_session_id: sessionId,
    });

    if (error) throw error;
    return data as GameSession;
  },
};
