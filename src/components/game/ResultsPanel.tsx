import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Award,
  Crown,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react-native';
import {
  AppInput,
  GlassCard,
  GradientButton,
  PlayerAvatar,
} from '@/components/ui';
import { supabase } from '@/services/supabase/client';
import {
  LeaderboardEntry,
  resultsService,
  RoundResults,
} from '@/services/supabase/resultsService';
import { useAuthStore } from '@/store/authStore';
import { ConfettiBurst } from './ConfettiBurst';
import { feedback } from '@/utils/feedback';
import { gradients, palette, radius, shadows, spacing, typography } from '@/theme';

interface ResultsPanelProps {
  sessionId: string;
  roundId: string;
  currentRound: number;
  totalRounds: number;
  isFinished: boolean;
  isSpy: boolean;
  isHost: boolean;
  onNextRound: () => void;
}

export function ResultsPanel({
  sessionId,
  roundId,
  currentRound,
  totalRounds,
  isFinished,
  isSpy,
  isHost,
  onNextRound,
}: ResultsPanelProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar-EG';
  const user = useAuthStore((s) => s.user);

  const [results, setResults] = useState<RoundResults | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [guessText, setGuessText] = useState('');
  const [submittingGuess, setSubmittingGuess] = useState(false);

  const loadData = async () => {
    try {
      const [res, board] = await Promise.all([
        resultsService.getRoundResults(roundId),
        resultsService.getLeaderboard(sessionId),
      ]);
      setResults(res);
      setLeaderboard(board);
      if (res.winner_side === 'PLAYERS' || isFinished) {
        feedback.win();
      }
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const channel = supabase
      .channel(`results:${sessionId}:${roundId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'scores',
          filter: `session_id=eq.${sessionId}`,
        },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => {});
    };
  }, [roundId, sessionId]);

  const handleGuessSubmit = async () => {
    if (!guessText.trim() || submittingGuess) return;
    setSubmittingGuess(true);
    try {
      await resultsService.submitSpyGuess(roundId, guessText);
      setGuessText('');
      await loadData();
    } catch (err) {
      Alert.alert(
        t('app.name'),
        err instanceof Error ? err.message : t('room.errors.generic')
      );
    } finally {
      setSubmittingGuess(false);
    }
  };

  if (loading || !results) {
    return (
      <GlassCard style={styles.loadingCard}>
        <ActivityIndicator color={palette.primaryPurple} />
      </GlassCard>
    );
  }

  const secretWord = isArabic
    ? results.secret_word_ar
    : results.secret_word_en;
  const isLastRound = currentRound >= totalRounds;
  const champion = leaderboard[0];

  return (
    <View style={styles.wrapper}>
      <ConfettiBurst active={isFinished || results.winner_side === 'PLAYERS'} />
      {/* Dramatic Imposter / Spy Reveal Card */}
      <Animated.View entering={ZoomIn.duration(450)}>
      <LinearGradient
        colors={
          results.winner_side === 'PLAYERS'
            ? gradients.success
            : gradients.actionOrange
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.revealCard, shadows.glowPink]}
      >
        <Text style={styles.outcomeTitle}>
          {results.winner_side === 'PLAYERS'
            ? t('results.playersWon')
            : t('results.spyWon')}
        </Text>

        <View style={styles.imposterSection}>
          <View style={styles.imposterLabelRow}>
            <ShieldAlert size={16} color={palette.white} />
            <Text style={styles.imposterLabel}>
              {t('results.theImposterWas')}
            </Text>
          </View>

          <View style={styles.spiesList}>
            {results.spies.map((spy) => (
              <View key={spy.player_id} style={styles.spyPill}>
                <PlayerAvatar avatarUrl={spy.avatar_url} size={44} />
                <Text style={styles.spyName}>{spy.username}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.wordRevealBox}>
          <Text style={styles.wordRevealLabel}>
            {t('results.secretWordWas')}
          </Text>
          <Text style={styles.wordRevealValue}>{secretWord}</Text>
        </View>
      </LinearGradient>
      </Animated.View>

      {/* Spy Guess Section */}
      {!isFinished && isSpy && results.spy_guessed_word === null ? (
        <GlassCard elevated style={styles.card}>
          <View style={styles.rowHeader}>
            <Sparkles size={18} color={palette.sunnyYellow} />
            <Text style={styles.cardTitle}>{t('results.spyGuessTitle')}</Text>
          </View>
          <AppInput
            placeholder={t('results.spyGuessPlaceholder')}
            value={guessText}
            onChangeText={setGuessText}
          />
          <GradientButton
            title={t('results.submitGuess')}
            onPress={handleGuessSubmit}
            loading={submittingGuess}
            colors={gradients.gold}
          />
        </GlassCard>
      ) : null}

      {results.spy_guessed_word ? (
        <GlassCard
          style={[
            styles.guessResultCard,
            {
              borderColor: results.spy_guess_correct
                ? palette.mintGreen
                : palette.danger,
            },
          ]}
        >
          <Text
            style={[
              styles.guessResultText,
              {
                color: results.spy_guess_correct
                  ? palette.mintGreen
                  : palette.danger,
              },
            ]}
          >
            {results.spy_guess_correct
              ? t('results.guessCorrect', { word: results.spy_guessed_word })
              : t('results.guessWrong', { word: results.spy_guessed_word })}
          </Text>
        </GlassCard>
      ) : null}

      {/* Vote Breakdown */}
      <GlassCard style={styles.card}>
        <Text style={styles.cardTitle}>{t('results.votesBreakdown')}</Text>
        {results.vote_tallies.length === 0 ? (
          <Text style={styles.emptyText}>{t('results.noVotes')}</Text>
        ) : (
          <View style={styles.list}>
            {results.vote_tallies.map((vt) => (
              <View key={vt.player_id} style={styles.rowItem}>
                <PlayerAvatar avatarUrl={vt.avatar_url} size={36} />
                <Text style={styles.rowName}>{vt.username}</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countText}>
                    {t('results.votesCount', { count: vt.vote_count })}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </GlassCard>

      {/* Leaderboard */}
      <Animated.View entering={FadeInDown.delay(180).duration(400)}>
      <GlassCard elevated style={styles.card}>
        <View style={styles.rowHeader}>
          <Trophy size={20} color={palette.sunnyYellow} />
          <Text style={styles.cardTitle}>{t('results.leaderboard')}</Text>
        </View>

        {isFinished && champion ? (
          <LinearGradient
            colors={gradients.gold}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.championBanner}
          >
            <Crown size={24} color={palette.backgroundDeep} />
            <Text style={styles.championText}>
              {t('results.finalWinner')}: {champion.username} (
              {t('results.points', { pts: champion.total_points })})
            </Text>
          </LinearGradient>
        ) : null}

        <View style={styles.list}>
          {leaderboard.map((entry, idx) => {
            const isMe = entry.player_id === user?.id;
            return (
              <View
                key={entry.player_id}
                style={[styles.rowItem, isMe && styles.rowItemMe]}
              >
                <View style={styles.rankBadge}>
                  {idx === 0 ? (
                    <Award size={16} color={palette.sunnyYellow} />
                  ) : (
                    <Text style={styles.rankNum}>#{idx + 1}</Text>
                  )}
                </View>
                <PlayerAvatar avatarUrl={entry.avatar_url} size={38} />
                <Text style={styles.rowName}>{entry.username}</Text>
                <Text style={styles.pointsText}>
                  {t('results.points', { pts: entry.total_points })}
                </Text>
              </View>
            );
          })}
        </View>
      </GlassCard>
      </Animated.View>

      {/* Host Next Round / Finish */}
      {!isFinished && isHost ? (
        <GradientButton
          title={
            isLastRound ? t('results.finishGame') : t('results.nextRound')
          }
          onPress={onNextRound}
          colors={gradients.primary}
          icon={<ArrowRight size={18} color={palette.white} />}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.lg,
  },
  loadingCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
  },
  revealCard: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.lg,
  },
  outcomeTitle: {
    ...typography.h2,
    color: palette.white,
    textAlign: 'center',
  },
  imposterSection: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  imposterLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  imposterLabel: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  spiesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
  },
  spyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  spyName: {
    ...typography.h2,
    color: palette.white,
  },
  wordRevealBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    alignItems: 'center',
    gap: 2,
  },
  wordRevealLabel: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  wordRevealValue: {
    ...typography.h2,
    color: palette.white,
  },
  card: {
    gap: spacing.md,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.h3,
    color: palette.white,
    flex: 1,
  },
  guessResultCard: {
    borderWidth: 1.5,
  },
  guessResultText: {
    ...typography.bodyBold,
    textAlign: 'center',
  },
  emptyText: {
    ...typography.caption,
    color: palette.textMuted,
    textAlign: 'center',
  },
  list: {
    gap: spacing.sm,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: palette.backgroundDeep,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
  },
  rowItemMe: {
    borderColor: palette.primaryPurple,
  },
  rowName: {
    ...typography.bodyBold,
    color: palette.white,
    flex: 1,
  },
  countBadge: {
    backgroundColor: palette.surfaceElevated,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  countText: {
    ...typography.caption,
    color: palette.neonPink,
    fontWeight: '700',
  },
  rankBadge: {
    width: 28,
    alignItems: 'center',
  },
  rankNum: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '800',
  },
  pointsText: {
    ...typography.bodyBold,
    color: palette.sunnyYellow,
  },
  championBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  championText: {
    ...typography.bodyBold,
    color: palette.backgroundDeep,
  },
});
