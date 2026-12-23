import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { LogOut, ShieldCheck, UserCheck } from 'lucide-react-native';
import {
  AppBackground,
  GlassCard,
  GradientButton,
  PlayerAvatar,
} from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { gradients, palette, radius, spacing, typography } from '@/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const profile = useAuthStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const loading = useAuthStore((s) => s.loading);

  const handleLogout = async () => {
    await signOut();
    router.replace('/(auth)');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <Text style={styles.pageTitle}>{t('home.profile')}</Text>

          <GlassCard elevated style={styles.profileCard}>
            <PlayerAvatar
              avatarUrl={profile?.avatar_url}
              size={88}
              online={true}
            />
            <Text style={styles.username}>
              {profile?.username ?? 'Agent'}
            </Text>

            <View style={styles.statusPill}>
              {profile?.is_guest ? (
                <UserCheck size={14} color={palette.brightOrange} />
              ) : (
                <ShieldCheck size={14} color={palette.mintGreen} />
              )}
              <Text style={styles.statusText}>
                {profile?.is_guest
                  ? t('home.guestBadge')
                  : user?.email ?? 'Verified Agent'}
              </Text>
            </View>
          </GlassCard>

          <GradientButton
            title={t('auth.logout')}
            colors={gradients.danger}
            loading={loading}
            onPress={handleLogout}
            icon={<LogOut size={18} color={palette.white} />}
          />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.xl,
  },
  pageTitle: {
    ...typography.h1,
    color: palette.white,
  },
  profileCard: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxxl,
  },
  username: {
    ...typography.h1,
    color: palette.white,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: palette.backgroundDeep,
    borderWidth: 1,
    borderColor: palette.border,
  },
  statusText: {
    ...typography.caption,
    color: palette.textSecondary,
  },
});
