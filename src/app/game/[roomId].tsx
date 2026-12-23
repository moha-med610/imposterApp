import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  ShieldAlert,
  Sparkles,
  Vote,
} from 'lucide-react-native';
import {
  AppBackground,
  GlassCard,
  GradientButton,
  PlayerAvatar,
} from '@/components/ui';
import { ChatPanel } from '@/components/game/ChatPanel';
import { ResultsPanel } from '@/components/game/ResultsPanel';
import { VotingPanel } from '@/components/game/VotingPanel';
import { useAuthStore } from '@/store/authStore';
import { useGameStore } from '@/store/gameStore';
import { useRoomStore } from '@/store/roomStore';
import { gradients, palette, radius, shadows, spacing, typography } from '@/theme';

export default function GameScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar-EG';

  const user = useAuthStore((s) => s.user);
  const room = useRoomStore((s) => s.room);
  const players = useRoomStore((s) => s.players);

  const session = useGameStore((s) => s.session);
  const myAssignment = useGameStore((s) => s.myAssignment);
  const loading = useGameStore((s) => s.loading);
  const loadGameState = useGameStore((s) => s.loadGameState);
  const subscribeToSession = useGameStore((s) => s.subscribeToSession);
  const advancePhase = useGameStore((s) => s.advancePhase);
  const advanceTurn = useGameStore((s) => s.advanceTurn);

  const [revealed, setRevealed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const cardScale = useSharedValue(1);

  useEffect(() => {
    if (!roomId) return;
    loadGameState(roomId);
    const unsub = subscribeToSession(roomId);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        loadGameState(roomId);
      }
    });

    return () => {
      unsub();
      appStateSub.remove();
    };
  }, [loadGameState, roomId, subscribeToSession]);

  // Reset reveal state when moving to a new round
  useEffect(() => {
    setRevealed(false);
  }, [session?.current_round]);

  // Live countdown timer synced to server phase_ends_at
  useEffect(() => {
    if (!session?.phase_ends_at) {
      setSecondsLeft(null);
      return;
    }

    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(session.phase_ends_at!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [session?.phase_ends_at]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const handleToggleReveal = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    cardScale.value = withSpring(0.95, { damping: 12 }, () => {
      cardScale.value = withSpring(1, { damping: 12 });
    });
    setRevealed((prev) => !prev);
  };

  const handlePhaseAction = async (
    next: 'PLAYING' | 'VOTING' | 'RESULTS' | 'NEXT_ROUND'
  ) => {
    setBusy(true);
    try {
      await advancePhase(next);
    } catch (err) {
      Alert.alert(
        t('app.name'),
        err instanceof Error ? err.message : t('room.errors.generic')
      );
    } finally {
      setBusy(false);
    }
  };

  const handleNextTurn = async () => {
    setBusy(true);
    try {
      await advanceTurn();
    } catch (err) {
      Alert.alert(
        t('app.name'),
        err instanceof Error ? err.message : t('room.errors.generic')
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading || !session || !myAssignment) {
    return (
      <AppBackground style={styles.centered}>
        <ActivityIndicator size="large" color={palette.primaryPurple} />
      </AppBackground>
    );
  }

  const isHost = Boolean(room && user && room.host_id === user.id);
  const currentTurnPlayer = players.find(
    (p) => p.player_id === session.current_turn_player_id
  );
  const isMyTurn = session.current_turn_player_id === user?.id;

  const categoryLabel = isArabic
    ? myAssignment.category_name_ar
    : myAssignment.category_name_en;
  const secretWordLabel = isArabic
    ? myAssignment.secret_word_ar
    : myAssignment.secret_word_en;

  const phaseTitleMap: Record<string, string> = {
    WORD_REVEAL: t('game.phaseReveal'),
    PLAYING: t('game.phasePlaying'),
    VOTING: t('game.phaseVoting'),
    RESULTS: t('game.phaseResults'),
    FINISHED: t('game.phaseFinished'),
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Round & Phase Header */}
          <View style={styles.header}>
            <View style={styles.roundPill}>
              <Sparkles size={14} color={palette.sunnyYellow} />
              <Text style={styles.roundText}>
                {t('game.round', {
                  current: session.current_round,
                  total: session.total_rounds,
                })}
              </Text>
            </View>

            {secondsLeft !== null ? (
              <View style={styles.timerPill}>
                <Clock size={14} color={palette.mintGreen} />
                <Text style={styles.timerText}>{secondsLeft}s</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.phaseTitle}>
            {phaseTitleMap[session.phase] ?? session.phase}
          </Text>

          {/* Dramatic Secret Role / Word Card (during active round) */}
          {session.phase !== 'RESULTS' && session.phase !== 'FINISHED' ? (
            <Pressable onPress={handleToggleReveal}>
            <Animated.View style={cardAnimStyle}>
              {!revealed ? (
                <LinearGradient
                  colors={['#252A48', '#171A2E']}
                  style={[styles.roleCard, styles.hiddenCard, shadows.card]}
                >
                  <View style={styles.eyeCircle}>
                    <Eye size={40} color={palette.primaryPurple} />
                  </View>
                  <Text style={styles.tapTitle}>{t('game.tapToReveal')}</Text>
                </LinearGradient>
              ) : myAssignment.is_spy ? (
                <LinearGradient
                  colors={gradients.actionOrange}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.roleCard, shadows.glowPink]}
                >
                  <ShieldAlert size={48} color={palette.white} />
                  <Text style={styles.spyTitle}>{t('game.youAreSpy')}</Text>
                  <Text style={styles.spySubtitle}>
                    {t('game.spySubtitle')}
                  </Text>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>
                      {t('game.category')}: {categoryLabel}
                    </Text>
                  </View>
                  <View style={styles.hideHintRow}>
                    <EyeOff size={14} color="rgba(255,255,255,0.8)" />
                    <Text style={styles.hideHint}>{t('game.tapToHide')}</Text>
                  </View>
                </LinearGradient>
              ) : (
                <LinearGradient
                  colors={gradients.success}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.roleCard, shadows.glowPurple]}
                >
                  <Text style={styles.wordLabel}>
                    {t('game.yourSecretWord')}
                  </Text>
                  <Text style={styles.secretWord}>{secretWordLabel}</Text>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>
                      {t('game.category')}: {categoryLabel}
                    </Text>
                  </View>
                  <View style={styles.hideHintRow}>
                    <EyeOff size={14} color="rgba(255,255,255,0.8)" />
                    <Text style={styles.hideHint}>{t('game.tapToHide')}</Text>
                  </View>
                </LinearGradient>
              )}
            </Animated.View>
          </Pressable>
          ) : null}

          {/* PLAYING Phase Turn Banner */}
          {session.phase === 'PLAYING' && currentTurnPlayer ? (
            <GlassCard elevated style={styles.turnCard}>
              <Text style={styles.turnHeader}>{t('game.currentTurn')}</Text>
              <View style={styles.turnPlayerRow}>
                <PlayerAvatar
                  avatarUrl={currentTurnPlayer.profile?.avatar_url}
                  size={48}
                  online
                />
                <View style={styles.turnMeta}>
                  <Text style={styles.turnName}>
                    {currentTurnPlayer.profile?.username ?? 'Agent'}
                  </Text>
                  <Text
                    style={[
                      styles.turnStatus,
                      {
                        color: isMyTurn
                          ? palette.mintGreen
                          : palette.textSecondary,
                      },
                    ]}
                  >
                    {isMyTurn
                      ? t('game.yourTurn')
                      : t('game.waitingTurn', {
                          name: currentTurnPlayer.profile?.username ?? 'Agent',
                        })}
                  </Text>
                </View>
              </View>
            </GlassCard>
          ) : null}

          {/* VOTING Phase Interactive Panel */}
          {session.phase === 'VOTING' ? (
            <VotingPanel
              roundId={myAssignment.round_id}
              players={players}
              isHost={isHost}
              onRevealResults={() => handlePhaseAction('RESULTS')}
            />
          ) : null}

          {/* RESULTS / FINISHED Phase: Imposter Reveal, Spy Guess & Leaderboard */}
          {session.phase === 'RESULTS' || session.phase === 'FINISHED' ? (
            <ResultsPanel
              sessionId={session.id}
              roundId={myAssignment.round_id}
              currentRound={session.current_round}
              totalRounds={session.total_rounds}
              isFinished={session.phase === 'FINISHED'}
              isSpy={myAssignment.is_spy}
              isHost={isHost}
              onNextRound={() => handlePhaseAction('NEXT_ROUND')}
            />
          ) : null}

          {/* Real-Time Room Chat & Clue Feed */}
          {roomId ? (
            <ChatPanel
              roomId={roomId}
              roundId={myAssignment.round_id}
              isCluePhase={session.phase === 'PLAYING'}
              isMyTurn={isMyTurn}
            />
          ) : null}

          {/* Host & Turn Controls */}
          <View style={styles.controls}>
            {session.phase === 'WORD_REVEAL' && isHost ? (
              <GradientButton
                title={t('game.startClues')}
                onPress={() => handlePhaseAction('PLAYING')}
                loading={busy}
                colors={gradients.primary}
                icon={<ArrowRight size={18} color={palette.white} />}
              />
            ) : null}

            {session.phase === 'PLAYING' && (isHost || isMyTurn) ? (
              <GradientButton
                title={t('game.nextTurn')}
                onPress={handleNextTurn}
                loading={busy}
                colors={gradients.primary}
                icon={<ArrowRight size={18} color={palette.white} />}
              />
            ) : null}

            {session.phase === 'PLAYING' && isHost ? (
              <GradientButton
                title={t('game.startVoting')}
                onPress={() => handlePhaseAction('VOTING')}
                loading={busy}
                colors={gradients.actionPink}
                icon={<Vote size={18} color={palette.white} />}
              />
            ) : null}

            <GradientButton
              title={t('game.backToLobby')}
              variant="outline"
              onPress={() => router.replace('/(tabs)')}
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
    gap: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: palette.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: palette.border,
  },
  roundText: {
    ...typography.caption,
    color: palette.sunnyYellow,
    fontWeight: '700',
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(46, 216, 163, 0.14)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'rgba(46, 216, 163, 0.35)',
  },
  timerText: {
    ...typography.bodyBold,
    color: palette.mintGreen,
  },
  phaseTitle: {
    ...typography.hero,
    color: palette.white,
    textAlign: 'center',
  },
  roleCard: {
    minHeight: 240,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  hiddenCard: {
    borderWidth: 2,
    borderColor: palette.primaryPurple,
    borderStyle: 'dashed',
  },
  eyeCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapTitle: {
    ...typography.h3,
    color: palette.white,
    textAlign: 'center',
  },
  spyTitle: {
    ...typography.h1,
    color: palette.white,
    textAlign: 'center',
  },
  spySubtitle: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },
  wordLabel: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  secretWord: {
    fontSize: 36,
    fontWeight: '900',
    color: palette.white,
    textAlign: 'center',
  },
  categoryBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  categoryBadgeText: {
    ...typography.bodyBold,
    color: palette.white,
  },
  hideHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  hideHint: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  turnCard: {
    gap: spacing.md,
  },
  turnHeader: {
    ...typography.label,
    color: palette.primaryPurple,
  },
  turnPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  turnMeta: {
    flex: 1,
    gap: 2,
  },
  turnName: {
    ...typography.h3,
    color: palette.white,
  },
  turnStatus: {
    ...typography.caption,
  },
  votingNote: {
    ...typography.body,
    color: palette.sunnyYellow,
    textAlign: 'center',
  },
  controls: {
    gap: spacing.md,
  },
});
