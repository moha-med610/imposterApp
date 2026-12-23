import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Send, Sparkles } from 'lucide-react-native';
import { GlassCard, PlayerAvatar } from '@/components/ui';
import {
  chatService,
  MessageWithSender,
} from '@/services/supabase/chatService';
import { supabase } from '@/services/supabase/client';
import { useAuthStore } from '@/store/authStore';
import { palette, radius, spacing, typography } from '@/theme';

interface ChatPanelProps {
  roomId: string;
  roundId?: string | null;
  isCluePhase?: boolean;
  isMyTurn?: boolean;
}

export function ChatPanel({
  roomId,
  roundId,
  isCluePhase = false,
  isMyTurn = false,
}: ChatPanelProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);

  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [rateWarning, setRateWarning] = useState(false);

  const listRef = useRef<FlatList<MessageWithSender>>(null);
  const lastSentAtRef = useRef<number>(0);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;

    chatService
      .fetchMessages(roomId)
      .then((data) => {
        if (mounted) setMessages(data);
      })
      .catch(() => {});

    const channel = supabase
      .channel(`chat:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          chatService
            .fetchMessages(roomId)
            .then((data) => {
              if (mounted) setMessages(data);
            })
            .catch(() => {});
        }
      )
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!mounted || payload?.userId === user?.id) return;
        setTypingUser(payload?.username ?? null);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          if (mounted) setTypingUser(null);
        }, 2000);
      })
      .subscribe();

    return () => {
      mounted = false;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      supabase.removeChannel(channel).catch(() => {});
    };
  }, [roomId, user?.id]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  const handleTyping = (val: string) => {
    setText(val);
    setRateWarning(false);
    if (val.trim().length > 0 && user && profile) {
      supabase
        .channel(`chat:${roomId}`)
        .send({
          type: 'broadcast',
          event: 'typing',
          payload: { userId: user.id, username: profile.username },
        })
        .catch(() => {});
    }
  };

  const handleSend = async () => {
    if (!user || !text.trim() || sending) return;

    const now = Date.now();
    if (now - lastSentAtRef.current < 900) {
      setRateWarning(true);
      return;
    }

    setSending(true);
    try {
      await chatService.sendMessage({
        roomId,
        roundId,
        senderId: user.id,
        content: text,
        messageType: isCluePhase && isMyTurn ? 'clue' : 'chat',
      });
      lastSentAtRef.current = Date.now();
      setText('');
      setRateWarning(false);
    } catch {
      // Ignore transient errors
    } finally {
      setSending(false);
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <GlassCard style={styles.container}>
      <View style={styles.header}>
        <MessageSquare size={18} color={palette.electricBlue} />
        <Text style={styles.title}>{t('chat.title')}</Text>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        nestedScrollEnabled
        ListEmptyComponent={
          <Text style={styles.emptyText}>{t('chat.empty')}</Text>
        }
        renderItem={({ item }) => {
          if (item.message_type === 'system') {
            return (
              <View style={styles.systemBubble}>
                <Text style={styles.systemText}>{item.content}</Text>
              </View>
            );
          }

          const isMine = item.sender_id === user?.id;
          const isClue = item.message_type === 'clue';

          return (
            <View
              style={[
                styles.msgRow,
                isMine ? styles.msgRowMine : styles.msgRowOther,
              ]}
            >
              {!isMine ? (
                <PlayerAvatar avatarUrl={item.sender?.avatar_url} size={32} />
              ) : null}

              <View
                style={[
                  styles.bubble,
                  isMine ? styles.bubbleMine : styles.bubbleOther,
                  isClue && styles.bubbleClue,
                ]}
              >
                <View style={styles.bubbleMeta}>
                  <Text style={styles.senderName}>
                    {item.sender?.username ?? 'Agent'}
                  </Text>
                  {isClue ? (
                    <View style={styles.clueTag}>
                      <Sparkles size={10} color={palette.sunnyYellow} />
                      <Text style={styles.clueTagText}>
                        {t('chat.clueBadge')}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={styles.timestamp}>
                    {formatTime(item.created_at)}
                  </Text>
                </View>
                <Text style={styles.msgText}>{item.content}</Text>
              </View>
            </View>
          );
        }}
      />

      {typingUser ? (
        <Text style={styles.typingText}>
          {t('chat.typing', { name: typingUser })}
        </Text>
      ) : null}

      {rateWarning ? (
        <Text style={styles.rateText}>{t('chat.rateLimit')}</Text>
      ) : null}

      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={handleTyping}
          placeholder={
            isCluePhase && isMyTurn
              ? t('chat.cluePlaceholder')
              : t('chat.placeholder')
          }
          placeholderTextColor={palette.textMuted}
          maxLength={500}
          onSubmitEditing={handleSend}
          style={[
            styles.input,
            { textAlign: I18nManager.isRTL ? 'right' : 'left' },
          ]}
        />
        <Pressable
          onPress={handleSend}
          disabled={sending || !text.trim()}
          style={[
            styles.sendBtn,
            (!text.trim() || sending) && styles.sendBtnDisabled,
          ]}
        >
          <Send size={18} color={palette.white} />
        </Pressable>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    ...typography.h3,
    color: palette.white,
  },
  list: {
    maxHeight: 260,
    backgroundColor: palette.backgroundDeep,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
  },
  listContent: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  emptyText: {
    ...typography.caption,
    color: palette.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  systemBubble: {
    alignSelf: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  systemText: {
    ...typography.caption,
    color: palette.primaryPurple,
    fontWeight: '700',
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs + 2,
  },
  msgRowMine: {
    justifyContent: 'flex-end',
  },
  msgRowOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: radius.md,
    padding: spacing.sm + 2,
    gap: 3,
  },
  bubbleMine: {
    backgroundColor: 'rgba(139, 92, 246, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.45)',
  },
  bubbleOther: {
    backgroundColor: palette.surfaceElevated,
  },
  bubbleClue: {
    borderWidth: 1.5,
    borderColor: palette.sunnyYellow,
  },
  bubbleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  senderName: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.textSecondary,
  },
  clueTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(255, 217, 61, 0.16)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  clueTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: palette.sunnyYellow,
  },
  timestamp: {
    fontSize: 10,
    color: palette.textMuted,
  },
  msgText: {
    ...typography.body,
    color: palette.white,
  },
  typingText: {
    ...typography.caption,
    color: palette.mintGreen,
    fontStyle: 'italic',
  },
  rateText: {
    ...typography.caption,
    color: palette.brightOrange,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    height: 46,
    backgroundColor: palette.backgroundDeep,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: spacing.md,
    color: palette.white,
    fontSize: 14,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: palette.primaryPurple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});
