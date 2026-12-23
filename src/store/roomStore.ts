import { create } from 'zustand';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase/client';
import {
  RoomPlayerWithProfile,
  roomService,
} from '@/services/supabase/roomService';
import { Category, Room } from '@/types/database';

interface RoomState {
  room: Room | null;
  players: RoomPlayerWithProfile[];
  categories: Category[];
  onlinePlayerIds: string[];
  loading: boolean;
  error: string | null;

  loadLobby: (code: string) => Promise<void>;
  subscribeToLobby: (
    roomId: string,
    code: string,
    currentUser: { id: string; username: string }
  ) => () => void;
  leaveLobby: (roomId: string, playerId: string) => Promise<void>;
  resetRoom: () => void;
}

export const useRoomStore = create<RoomState>((set, get) => ({
  room: null,
  players: [],
  categories: [],
  onlinePlayerIds: [],
  loading: false,
  error: null,

  loadLobby: async (code) => {
    set({ loading: true, error: null });
    try {
      const details = await roomService.fetchRoomDetails(code);
      set({
        room: details.room,
        players: details.players,
        categories: details.categories,
        loading: false,
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'ROOM_NOT_FOUND',
      });
    }
  },

  subscribeToLobby: (roomId, code, currentUser) => {
    const channel: RealtimeChannel = supabase.channel(`lobby:${roomId}`, {
      config: {
        presence: {
          key: currentUser.id,
        },
      },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const onlineIds = Object.keys(state);
        set({ onlinePlayerIds: onlineIds });
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_players',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          // Refresh authoritative player list whenever someone joins/leaves
          roomService
            .fetchRoomDetails(code)
            .then((details) => {
              set({
                room: details.room,
                players: details.players,
                categories: details.categories,
              });
            })
            .catch(() => {});
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          set({ room: payload.new as Room });
        }
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            player_id: currentUser.id,
            username: currentUser.username,
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      channel.untrack().catch(() => {});
      supabase.removeChannel(channel).catch(() => {});
    };
  },

  leaveLobby: async (roomId, playerId) => {
    try {
      await roomService.leaveRoom(roomId, playerId);
    } finally {
      get().resetRoom();
    }
  },

  resetRoom: () => {
    set({
      room: null,
      players: [],
      categories: [],
      onlinePlayerIds: [],
      loading: false,
      error: null,
    });
  },
}));
