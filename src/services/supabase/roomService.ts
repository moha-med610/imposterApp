import { supabase } from './client';
import { UserProfile } from '@/types/auth';
import { Category, CustomWord, Room, RoomPlayer } from '@/types/database';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[idx];
  }
  return code;
}

export interface RoomPlayerWithProfile extends RoomPlayer {
  profile: UserProfile;
}

export interface RoomPreview {
  room: Room;
  playerCount: number;
  hostUsername: string;
}

export interface CreateRoomInput {
  hostId: string;
  name: string;
  maxPlayers: number;
  minPlayers: number;
  roundsCount: number;
  turnDurationSec: number;
  votingDurationSec: number;
  spiesCount: number;
  allowLateJoin: boolean;
  selectedCategoryIds: string[];
  customWords: CustomWord[];
}

export const roomService = {
  async createRoom(input: CreateRoomInput): Promise<Room> {
    let createdRoom: Room | null = null;
    let lastError: unknown = null;

    // Retry up to 5 times in the rare event of a 6-char code collision
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = generateRoomCode();
      const { data, error } = await supabase
        .from('rooms')
        .insert({
          code,
          name: input.name.trim(),
          host_id: input.hostId,
          status: 'WAITING',
          max_players: input.maxPlayers,
          min_players: input.minPlayers,
          rounds_count: input.roundsCount,
          turn_duration_sec: input.turnDurationSec,
          voting_duration_sec: input.votingDurationSec,
          spies_count: input.spiesCount,
          allow_late_join: input.allowLateJoin,
          selected_category_ids: input.selectedCategoryIds,
          custom_words: input.customWords,
        })
        .select()
        .single();

      if (!error && data) {
        createdRoom = data as Room;
        break;
      }

      lastError = error;
      if (error?.code !== '23505') {
        throw error;
      }
    }

    if (!createdRoom) {
      throw lastError ?? new Error('Failed to generate unique room code');
    }

    const { error: joinError } = await supabase.from('room_players').insert({
      room_id: createdRoom.id,
      player_id: input.hostId,
      is_host: true,
      is_connected: true,
    });

    if (joinError) {
      throw joinError;
    }

    return createdRoom;
  },

  async findRoomByCode(rawCode: string): Promise<RoomPreview> {
    const code = rawCode.trim().toUpperCase();
    const { data: room, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', code)
      .single();

    if (error || !room) {
      throw new Error('ROOM_NOT_FOUND');
    }

    const [{ count }, { data: hostProfile }] = await Promise.all([
      supabase
        .from('room_players')
        .select('*', { count: 'exact', head: true })
        .eq('room_id', room.id),
      supabase
        .from('profiles')
        .select('username')
        .eq('id', room.host_id)
        .single(),
    ]);

    return {
      room: room as Room,
      playerCount: count ?? 0,
      hostUsername: hostProfile?.username ?? 'Host',
    };
  },

  async joinRoom(roomId: string, playerId: string): Promise<Room> {
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single();

    if (roomError || !room) {
      throw new Error('ROOM_NOT_FOUND');
    }

    // Check if already in room
    const { data: existing } = await supabase
      .from('room_players')
      .select('id')
      .eq('room_id', roomId)
      .eq('player_id', playerId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('room_players')
        .update({ is_connected: true })
        .eq('id', existing.id);
      return room as Room;
    }

    if (room.status !== 'WAITING' && !room.allow_late_join) {
      throw new Error('GAME_ALREADY_STARTED');
    }

    const { count } = await supabase
      .from('room_players')
      .select('*', { count: 'exact', head: true })
      .eq('room_id', roomId);

    if ((count ?? 0) >= room.max_players) {
      throw new Error('ROOM_FULL');
    }

    const { error: insertError } = await supabase.from('room_players').insert({
      room_id: roomId,
      player_id: playerId,
      is_host: room.host_id === playerId,
      is_connected: true,
    });

    if (insertError) {
      throw insertError;
    }

    return room as Room;
  },

  async fetchRoomDetails(code: string): Promise<{
    room: Room;
    players: RoomPlayerWithProfile[];
    categories: Category[];
  }> {
    const normalized = code.trim().toUpperCase();
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', normalized)
      .single();

    if (roomError || !room) {
      throw new Error('ROOM_NOT_FOUND');
    }

    const typedRoom = room as Room;

    const [{ data: playersData, error: playersError }, { data: catData }] =
      await Promise.all([
        supabase
          .from('room_players')
          .select('*, profile:profiles(*)')
          .eq('room_id', typedRoom.id)
          .order('joined_at', { ascending: true }),
        typedRoom.selected_category_ids.length > 0
          ? supabase
              .from('categories')
              .select('*')
              .in('id', typedRoom.selected_category_ids)
          : Promise.resolve({ data: [] }),
      ]);

    if (playersError) {
      throw playersError;
    }

    return {
      room: typedRoom,
      players: (playersData ?? []) as RoomPlayerWithProfile[],
      categories: (catData ?? []) as Category[],
    };
  },

  async leaveRoom(roomId: string, playerId: string): Promise<void> {
    const { data: room } = await supabase
      .from('rooms')
      .select('id, host_id')
      .eq('id', roomId)
      .maybeSingle();

    if (!room) return;

    if (room.host_id === playerId) {
      // Find next player to promote as host
      const { data: others } = await supabase
        .from('room_players')
        .select('id, player_id')
        .eq('room_id', roomId)
        .neq('player_id', playerId)
        .order('joined_at', { ascending: true })
        .limit(1);

      if (others && others.length > 0) {
        const nextHost = others[0];
        await supabase
          .from('rooms')
          .update({ host_id: nextHost.player_id })
          .eq('id', roomId);
      } else {
        // Last player leaving: delete room (cascades to room_players)
        await supabase.from('rooms').delete().eq('id', roomId);
        return;
      }
    }

    await supabase
      .from('room_players')
      .delete()
      .eq('room_id', roomId)
      .eq('player_id', playerId);
  },
};
