import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Href, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import {
  Crown,
  LogOut,
  Play,
  Share2,
  Shield,
  Timer,
  Users,
} from 'lucide-react-native';
import {
  AppBackground,
  GlassCard,
  GradientButton,
  PlayerAvatar,
} from '@/components/ui';
import { gameService } from '@/services/supabase/gameService';
import { useAuthStore } from '@/store/authStore';
import { useRoomStore } from '@/store/roomStore';
import { gradients, palette, radius, shadows, spacing, typography } from '@/theme';

export default function LobbyScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar-EG';

  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);

  const room = useRoomStore((s) => s.room);
  const players = useRoomStore((s) => s.players);
  const categories = useRoomStore((s) => s.categories);
  const onlinePlayerIds = useRoomStore((s) => s.onlinePlayerIds);
  const loading = useRoomStore((s) => s.loading);
  const loadLobby = useRoomStore((s) => s.loadLobby);
  const subscribeToLobby = useRoomStore((s) => s.subscribeToLobby);
  const leaveLobby = useRoomStore((s) => s.leaveLobby);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!code) return;
    loadLobby(code);
  }, [code, loadLobby]);

  useEffect(() => {
    if (!room?.id || !user || !profile) return;
    const unsubscribe = subscribeToLobby(room.id, room.code, {
      id: user.id,
      username: profile.username,
    });
    return unsubscribe;
  }, [profile, room?.code, room?.id, subscribeToLobby, user]);

  // Auto-navigate all players to Game Screen when host starts the game
  useEffect(() => {
    if (room?.id && room.status === 'IN_GAME') {
      router.replace(`/game/${room.id}` as Href);
    }
  }, [room?.id, room?.status]);

  const isHost = Boolean(room && user && room.host_id === user.id);
  const canStart = Boolean(room && players.length >= room.min_players);

  const handleShareCode = async () => {
    if (!room) return;
    await Share.share({
      message: t('room.shareMessage', { code: room.code }),
    }).catch(() => {});
  };

  const handleLeave = async () => {
    if (room && user) {
      await leaveLobby(room.id, user.id);
    }
    router.replace('/(tabs)');
  };

  const handleStartGame = async () => {
    if (!room) return;
    setStarting(true);
    try {
      await gameService.startGame(room.id);
      router.replace(`/game/${room.id}` as Href);
    } catch (err) {
      Alert.alert(
        t('app.name'),
        err instanceof Error ? err.message : t('room.errors.generic')
      );
    } finally {
      setStarting(false);
    }
  };

  if (loading || !room) {
    return (
      <AppBackground style={styles.centered}>
        <ActivityIndicator size="large" color={palette.primaryPurple} />
      </AppBackground>
    );
  }

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.lobbyLabel}>{t('room.lobbyTitle')}</Text>
              <Text style={styles.roomName}>{room.name}</Text>
            </View>
            <Pressable onPress={handleLeave} style={styles.leaveIconBtn}>
              <LogOut size={20} color={palette.danger} />
            </Pressable>
          </View>

          {/* Room Code Hero Card */}
          <LinearGradient
            colors={gradients.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.codeCard, shadows.glowPurple]}
          >
            <View>
              <Text style={styles.codeLabel}>{t('room.roomCode')}</Text>
              <Text style={styles.codeValue}>{room.code}</Text>
            </View>

            <Pressable onPress={handleShareCode} style={styles.shareBtn}>
              <Share2 size={18} color={palette.white} />
              <Text style={styles.shareText}>{t('room.shareCode')}</Text>
            </Pressable>
          </LinearGradient>

          {/* Players List */}
          <GlassCard style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.row}>
                <Users size={18} color={palette.mintGreen} />
                <Text style={styles.cardTitle}>
                  {t('room.playersCount', {
                    count: players.length,
                    max: room.max_players,
                  })}
                </Text>
              </View>
              {!canStart ? (
                <Text style={styles.needPlayersHint}>
                  {t('room.needMorePlayers', { min: room.min_players })}
                </Text>
              ) : null}
            </View>

            <View style={styles.playersList}>
              {players.map((item) => {
                const isOnline =
                  onlinePlayerIds.includes(item.player_id) ||
                  item.player_id === user?.id;
                const playerIsHost = item.player_id === room.host_id;

                return (
                  <View key={item.id} style={styles.playerRow}>
                    <PlayerAvatar
                      avatarUrl={item.profile?.avatar_url}
                      size={44}
                      online={isOnline}
                    />
                    <View style={styles.playerMeta}>
                      <View style={styles.row}>
                        <Text style={styles.playerName}>
                          {item.profile?.username ?? 'Agent'}
                        </Text>
                        {playerIsHost ? (
                          <View style={styles.hostBadge}>
                            <Crown size={12} color={palette.sunnyYellow} />
                            <Text style={styles.hostText}>
                              {t('room.host')}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color: isOnline
                              ? palette.mintGreen
                              : palette.textMuted,
                          },
                        ]}
                      >
                        {isOnline ? t('room.online') : t('room.offline')}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </GlassCard>

          {/* Settings & Categories Summary */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t('room.settingsSummary')}</Text>
            <View style={styles.settingsPills}>
              <View style={styles.settingPill}>
                <Shield size={14} color={palette.neonPink} />
                <Text style={styles.settingPillText}>
                  {room.spies_count} {t('room.spiesCount')}
                </Text>
              </View>
              <View style={styles.settingPill}>
                <Timer size={14} color={palette.electricBlue} />
                <Text style={styles.settingPillText}>
                  {room.rounds_count} {t('room.rounds')} · {room.turn_duration_sec}s
                </Text>
              </View>
            </View>

            <Text style={styles.subLabel}>{t('room.categories')}</Text>
            <View style={styles.chipsWrap}>
              {categories.map((cat) => (
                <View key={cat.id} style={styles.catChip}>
                  <Text>{cat.icon}</Text>
                  <Text style={styles.catChipText}>
                    {isArabic ? cat.name_ar : cat.name_en}
                  </Text>
                </View>
              ))}
            </View>
          </GlassCard>

          {/* Actions */}
          <View style={styles.actions}>
            {isHost ? (
              <GradientButton
                title={t('room.startGame')}
                onPress={handleStartGame}
                loading={starting}
                disabled={!canStart}
                colors={gradients.success}
                icon={<Play size={18} color={palette.white} />}
              />
            ) : (
              <GlassCard style={styles.waitingBanner}>
                <Text style={styles.waitingText}>
                  {t('room.waitingForPlayers')}
                </Text>
              </GlassCard>
            )}

            <GradientButton
              title={t('room.leaveRoom')}
              variant="outline"
              onPress={handleLeave}
              icon={<LogOut size={18} color={palette.danger} />}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safe: {
    flex: 1,
  },
  scroll: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lobbyLabel: {
    ...typography.label,
    color: palette.primaryPurple,
  },
  roomName: {
    ...typography.h1,
    color: palette.white,
  },
  leaveIconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeCard: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeLabel: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  codeValue: {
    fontSize: 32,
    fontWeight: '900',
    color: palette.white,
    letterSpacing: 5,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
  },
  shareText: {
    ...typography.caption,
    color: palette.white,
    fontWeight: '700',
  },
  card: {
    gap: spacing.md,
  },
  cardHeader: {
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.h3,
    color: palette.white,
  },
  needPlayersHint: {
    ...typography.caption,
    color: palette.brightOrange,
  },
  playersList: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: palette.backgroundDeep,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
  },
  playerMeta: {
    flex: 1,
    gap: 2,
  },
  playerName: {
    ...typography.bodyBold,
    color: palette.white,
  },
  hostBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 217, 61, 0.14)',
  },
  hostText: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.sunnyYellow,
  },
  statusText: {
    ...typography.caption,
  },
  settingsPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  settingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: palette.backgroundDeep,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  settingPillText: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '600',
  },
  subLabel: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '700',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: palette.surfaceElevated,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  catChipText: {
    ...typography.caption,
    color: palette.white,
    fontWeight: '600',
  },
  actions: {
    gap: spacing.md,
  },
  waitingBanner: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  waitingText: {
    ...typography.body,
    color: palette.textSecondary,
  },
});
