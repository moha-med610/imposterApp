import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Href, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, KeyRound, Search, Users } from 'lucide-react-native';
import {
  AppBackground,
  AppInput,
  GlassCard,
  GradientButton,
} from '@/components/ui';
import { RoomPreview, roomService } from '@/services/supabase/roomService';
import { useAuthStore } from '@/store/authStore';
import { gradients, palette, radius, spacing, typography } from '@/theme';

export default function JoinRoomScreen() {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar-EG';
  const user = useAuthStore((s) => s.user);

  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [searching, setSearching] = useState(false);
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mapRoomError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ROOM_NOT_FOUND') return t('room.errors.notFound');
    if (msg === 'ROOM_FULL') return t('room.errors.roomFull');
    if (msg === 'GAME_ALREADY_STARTED') return t('room.errors.gameStarted');
    return msg || t('room.errors.generic');
  };

  const handleFindRoom = async () => {
    setErrorMsg(null);
    setPreview(null);
    const normalized = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      setErrorMsg(t('room.errors.invalidCode'));
      return;
    }

    setSearching(true);
    try {
      const found = await roomService.findRoomByCode(normalized);
      setPreview(found);
    } catch (err) {
      setErrorMsg(mapRoomError(err));
    } finally {
      setSearching(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!preview || !user) return;
    setErrorMsg(null);
    setJoining(true);
    try {
      const joined = await roomService.joinRoom(preview.room.id, user.id);
      router.replace(`/room/${joined.code}` as Href);
    } catch (err) {
      setErrorMsg(mapRoomError(err));
    } finally {
      setJoining(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft
              size={20}
              color={palette.white}
              style={{ transform: [{ scaleX: isArabic ? -1 : 1 }] }}
            />
          </Pressable>
          <Text style={styles.pageTitle}>{t('room.joinTitle')}</Text>
          <View style={styles.backBtnPlaceholder} />
        </View>

        <View style={styles.content}>
          <GlassCard style={styles.card}>
            <AppInput
              label={t('room.enterCode')}
              placeholder={t('room.codePlaceholder')}
              value={code}
              onChangeText={(txt) => {
                setCode(txt.toUpperCase());
                setErrorMsg(null);
              }}
              autoCapitalize="characters"
              maxLength={6}
              style={styles.codeInput}
              leftIcon={<KeyRound size={18} color={palette.neonPink} />}
            />

            <GradientButton
              title={t('room.findRoom')}
              onPress={handleFindRoom}
              loading={searching}
              colors={gradients.primary}
              icon={<Search size={18} color={palette.white} />}
            />
          </GlassCard>

          {preview ? (
            <GlassCard elevated style={styles.previewCard}>
              <Text style={styles.previewBadge}>{t('room.roomPreview')}</Text>
              <Text style={styles.roomName}>{preview.room.name}</Text>

              <View style={styles.metaRow}>
                <View style={styles.metaPill}>
                  <Users size={15} color={palette.mintGreen} />
                  <Text style={styles.metaText}>
                    {t('room.playersCount', {
                      count: preview.playerCount,
                      max: preview.room.max_players,
                    })}
                  </Text>
                </View>
                <View style={styles.metaPill}>
                  <Text style={styles.metaText}>
                    {t('room.host')}: {preview.hostUsername}
                  </Text>
                </View>
              </View>

              <GradientButton
                title={t('room.joinButton')}
                onPress={handleJoinRoom}
                loading={joining}
                colors={gradients.actionPink}
              />
            </GlassCard>
          ) : null}

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPlaceholder: {
    width: 42,
  },
  pageTitle: {
    ...typography.h2,
    color: palette.white,
  },
  content: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.xl,
  },
  card: {
    gap: spacing.lg,
  },
  codeInput: {
    letterSpacing: 4,
    fontWeight: '800',
    fontSize: 18,
  },
  previewCard: {
    gap: spacing.md,
    borderColor: palette.primaryPurple,
    borderWidth: 1.5,
  },
  previewBadge: {
    ...typography.label,
    color: palette.mintGreen,
  },
  roomName: {
    ...typography.h1,
    color: palette.white,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: palette.backgroundDeep,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  metaText: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 93, 115, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 93, 115, 0.4)',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: palette.danger,
    textAlign: 'center',
  },
});
