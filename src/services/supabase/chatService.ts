import { supabase } from './client';
import { UserProfile } from '@/types/auth';
import { Message } from '@/types/database';

export interface MessageWithSender extends Message {
  sender?: Pick<UserProfile, 'id' | 'username' | 'avatar_url'> | null;
}

export const chatService = {
  async fetchMessages(roomId: string): Promise<MessageWithSender[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*, sender:profiles(id, username, avatar_url)')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (error) throw error;
    return (data ?? []) as MessageWithSender[];
  },

  async sendMessage(params: {
    roomId: string;
    roundId?: string | null;
    senderId: string;
    content: string;
    messageType?: 'chat' | 'clue';
  }): Promise<void> {
    const trimmed = params.content.trim();
    if (!trimmed || trimmed.length > 500) {
      throw new Error('Message must be between 1 and 500 characters');
    }

    const { error } = await supabase.from('messages').insert({
      room_id: params.roomId,
      round_id: params.roundId ?? null,
      sender_id: params.senderId,
      message_type: params.messageType ?? 'chat',
      content: trimmed,
    });

    if (error) throw error;
  },
};
