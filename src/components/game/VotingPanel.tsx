import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check, CheckCircle2, Vote } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { GlassCard, GradientButton, PlayerAvatar } from '@/components/ui';
import { feedback } from '@/utils/feedback';
import { supabase } from '@/services/supabase/client';
import { RoomPlayerWithProfile } from '@/services/supabase/roomService';
import { votingService } from '@/services/supabase/votingService';
import { useAuthStore } from '@/store/authStore';
import { gradients, palette, radius, spacing, typography } from '@/theme';

interface VotingPanelProps {
  roundId: string;
  players: RoomPlayerWithProfile[];
  isHost: boolean;
  onRevealResults: () => void;
}

export function VotingPanel({
  roundId,
  players,
  isHost,
  onRevealResults,
}: VotingPanelProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  const [selectedSuspect, setSelectedSuspect] = useState<string | null>(null);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [votedPlayerIds, setVotedPlayerIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;

    const refreshVotes = async () => {
      try {
        const [statusIds, mine] = await Promise.all([
          votingService.getVotingStatus(roundId),
          user ? votingService.getMyVote(roundId, user.id) : Promise.resolve(null),
        ]);
        if (mounted) {
          setVotedPlayerIds(statusIds);
          if (mine) {
            setMyVote(mine);
            setSelectedSuspect(mine);
          }
        }
      } catch {
        // Ignore transient fetch errors
      }
    };

    refreshVotes();

    const channel = supabase
      .channel(`votes:${roundId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'votes',
          filter: `round_id=eq.${roundId}`,
        },
        () => {
          refreshVotes();
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel).catch(() => {});
    };
  }, [roundId, user]);

  const handleSubmitVote = async () => {
    if (!user || !selectedSuspect || myVote) return;
    setSubmitting(true);
    try {
      await votingService.submitVote({
        roundId,
        voterId: user.id,
        suspectedPlayerId: selectedSuspect,
      });
      setMyVote(selectedSuspect);
      feedback.vote();
      const updatedIds = await votingService.getVotingStatus(roundId);
      setVotedPlayerIds(updatedIds);
    } catch (err) {
      Alert.alert(
        t('app.name'),
        err instanceof Error ? err.message : t('room.errors.generic')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const eligibleSuspects = players.filter((p) => p.player_id !== user?.id);
  const progressPct =
    players.length > 0
      ? Math.min(100, Math.round((votedPlayerIds.length / players.length) * 100))
      : 0;

  return (
    <Animated.View entering={FadeInDown.duration(350)}>
    <GlassCard elevated style={styles.container}>
      <View style={styles.header}>
        <Vote size={22} color={palette.neonPink} />
        <View style={styles.headerText}>
          <Text style={styles.title}>{t('voting.title')}</Text>
          <Text style={styles.subtitle}>{t('voting.subtitle')}</Text>
        </View>
      </View>

      {/* Voting Progress Bar */}
      <View style={styles.progressSection}>
        <View style={styles.progressRow}>
          <Text style={styles.progressLabel}>
            {t('voting.progress', {
              voted: votedPlayerIds.length,
              total: players.length,
            })}
          </Text>
          <Text style={styles.progressPct}>{progressPct}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>

      {/* Suspect Selection Cards */}
      <View style={styles.playersList}>
        {eligibleSuspects.map((player) => {
          const isSelected = selectedSuspect === player.player_id;
          const hasVoted = votedPlayerIds.includes(player.player_id);

          return (
            <Pressable
              key={player.id}
              disabled={Boolean(myVote)}
              onPress={() => setSelectedSuspect(player.player_id)}
              style={[
                styles.playerCard,
                isSelected && styles.playerCardSelected,
              ]}
            >
              <PlayerAvatar
                avatarUrl={player.profile?.avatar_url}
                size={42}
              />
              <View style={styles.playerMeta}>
                <Text style={styles.playerName}>
                  {player.profile?.username ?? 'Agent'}
                </Text>
                {hasVoted ? (
                  <View style={styles.votedBadge}>
                    <CheckCircle2 size={12} color={palette.mintGreen} />
                    <Text style={styles.votedText}>
                      {t('voting.votedBadge')}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View
                style={[
                  styles.radioCircle,
                  isSelected && styles.radioCircleActive,
                ]}
              >
                {isSelected ? (
                  <Check size={14} color={palette.white} strokeWidth={3} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {myVote ? (
        <View style={styles.lockedBanner}>
          <Text style={styles.lockedText}>{t('voting.voteLocked')}</Text>
        </View>
      ) : (
        <GradientButton
          title={t('voting.submitVote')}
          onPress={handleSubmitVote}
          disabled={!selectedSuspect}
          loading={submitting}
          colors={gradients.actionPink}
        />
      )}

      {isHost ? (
        <GradientButton
          title={t('voting.revealResults')}
          onPress={onRevealResults}
          colors={gradients.actionOrange}
        />
      ) : null}
    </GlassCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.h2,
    color: palette.white,
  },
  subtitle: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  progressSection: {
    gap: spacing.xs + 2,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '700',
  },
  progressPct: {
    ...typography.caption,
    color: palette.mintGreen,
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: palette.backgroundDeep,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: palette.mintGreen,
    borderRadius: radius.full,
  },
  playersList: {
    gap: spacing.sm,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: palette.backgroundDeep,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: palette.border,
  },
  playerCardSelected: {
    borderColor: palette.neonPink,
    backgroundColor: 'rgba(236, 72, 153, 0.14)',
  },
  playerMeta: {
    flex: 1,
    gap: 2,
  },
  playerName: {
    ...typography.bodyBold,
    color: palette.white,
  },
  votedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  votedText: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.mintGreen,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: palette.borderBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    backgroundColor: palette.neonPink,
    borderColor: palette.neonPink,
  },
  lockedBanner: {
    backgroundColor: 'rgba(46, 216, 163, 0.14)',
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(46, 216, 163, 0.35)',
  },
  lockedText: {
    ...typography.bodyBold,
    color: palette.mintGreen,
    textAlign: 'center',
  },
});
