import { create } from 'zustand';
import { supabase } from '@/services/supabase/client';
import { gameService } from '@/services/supabase/gameService';
import {
  GamePhase,
  GameRound,
  GameSession,
  RoundAssignment,
} from '@/types/database';

interface GameState {
  session: GameSession | null;
  currentRound: GameRound | null;
  myAssignment: RoundAssignment | null;
  loading: boolean;
  error: string | null;

  loadGameState: (roomId: string) => Promise<void>;
  subscribeToSession: (roomId: string) => () => void;
  advancePhase: (nextPhase: GamePhase) => Promise<void>;
  advanceTurn: () => Promise<void>;
  resetGame: () => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  session: null,
  currentRound: null,
  myAssignment: null,
  loading: false,
  error: null,

  loadGameState: async (roomId) => {
    set({ loading: true, error: null });
    try {
      const session = await gameService.fetchActiveSession(roomId);
      if (!session) {
        set({ session: null, currentRound: null, myAssignment: null, loading: false });
        return;
      }

      const round = await gameService.fetchRoundByNumber(
        session.id,
        session.current_round
      );

      let assignment: RoundAssignment | null = null;
      if (round) {
        assignment = await gameService.getMyRoundAssignment(round.id);
      }

      set({
        session,
        currentRound: round,
        myAssignment: assignment,
        loading: false,
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load game state',
      });
    }
  },

  subscribeToSession: (roomId) => {
    const channel = supabase
      .channel(`game:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_sessions',
          filter: `room_id=eq.${roomId}`,
        },
        async (payload) => {
          const nextSession = payload.new as GameSession;
          const prevSession = get().session;

          set({ session: nextSession });

          // If round changed or we don't have assignment yet, fetch private role
          if (
            !prevSession ||
            prevSession.current_round !== nextSession.current_round ||
            !get().myAssignment
          ) {
            try {
              const round = await gameService.fetchRoundByNumber(
                nextSession.id,
                nextSession.current_round
              );
              if (round) {
                const assignment = await gameService.getMyRoundAssignment(round.id);
                set({ currentRound: round, myAssignment: assignment });
              }
            } catch {
              // Ignore transient fetch errors during round creation
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => {});
    };
  },

  advancePhase: async (nextPhase) => {
    const session = get().session;
    if (!session) return;
    const updated = await gameService.advancePhase(session.id, nextPhase);
    set({ session: updated });
  },

  advanceTurn: async () => {
    const session = get().session;
    if (!session) return;
    const updated = await gameService.advanceTurn(session.id);
    set({ session: updated });
  },

  resetGame: () => {
    set({
      session: null,
      currentRound: null,
      myAssignment: null,
      loading: false,
      error: null,
    });
  },
}));
