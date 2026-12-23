import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { Eye } from 'lucide-react-native';
import { AppBackground } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { gradients, palette, radius, shadows, spacing, typography } from '@/theme';

export default function SplashRoute() {
  const { t } = useTranslation();
  const initialized = useAuthStore((s) => s.initialized);
  const session = useAuthStore((s) => s.session);
  const hasCompletedOnboarding = useSettingsStore(
    (s) => s.hasCompletedOnboarding
  );
  const hydrated = useSettingsStore((s) => s.hydrated);

  const logoScale = useSharedValue(0.6);
  const logoOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(16);
  const creditOpacity = useSharedValue(0);
  const glowScale = useSharedValue(1);
  const progressWidth = useSharedValue(0);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 600 });
    logoScale.value = withSpring(1, { damping: 12, stiffness: 120 });

    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.16, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    titleOpacity.value = withDelay(
      280,
      withTiming(1, { duration: 550 })
    );
    titleTranslateY.value = withDelay(
      280,
      withSpring(0, { damping: 14, stiffness: 130 })
    );

    creditOpacity.value = withDelay(
      650,
      withTiming(1, { duration: 700 })
    );

    progressWidth.value = withDelay(
      250,
      withTiming(100, { duration: 1950, easing: Easing.out(Easing.cubic) })
    );
  }, [
    creditOpacity,
    glowScale,
    logoOpacity,
    logoScale,
    progressWidth,
    titleOpacity,
    titleTranslateY,
  ]);

  useEffect(() => {
    if (!initialized || !hydrated) return;

    const timer = setTimeout(() => {
      if (!hasCompletedOnboarding) {
        router.replace('/onboarding');
      } else if (session) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(auth)');
      }
    }, 2300);

    return () => clearTimeout(timer);
  }, [hasCompletedOnboarding, hydrated, initialized, session]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const glowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
  }));

  const titleAnimStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }],
  }));

  const creditAnimStyle = useAnimatedStyle(() => ({
    opacity: creditOpacity.value,
  }));

  const progressAnimStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }));

  return (
    <AppBackground style={styles.container}>
      <View style={styles.centerContent}>
        {/* Animated Logo + Glow */}
        <View style={styles.logoContainer}>
          <Animated.View style={[styles.glowRing, glowAnimStyle]}>
            <LinearGradient
              colors={['rgba(139, 92, 246, 0.35)', 'rgba(236, 72, 153, 0.18)']}
              style={styles.glowGradient}
            />
          </Animated.View>

          <Animated.View style={[styles.logoBadge, shadows.glowPurple, logoAnimStyle]}>
            <LinearGradient
              colors={gradients.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoGradient}
            >
              <Eye size={52} color={palette.white} strokeWidth={2.4} />
            </LinearGradient>
          </Animated.View>
        </View>

        {/* Game Name & Tagline */}
        <Animated.View style={[styles.titleBlock, titleAnimStyle]}>
          <Text style={styles.gameName}>{t('app.name')}</Text>
          <Text style={styles.tagline}>{t('app.tagline')}</Text>
        </Animated.View>

        {/* Mandatory Developer Credit (Never Translated) */}
        <Animated.View style={[styles.creditBlock, creditAnimStyle]}>
          <Text style={styles.creditText}>Developed By Mohamed Khaled</Text>
        </Animated.View>
      </View>

      {/* Bottom Loading Bar */}
      <View style={styles.footer}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressBarWrap, progressAnimStyle]}>
            <LinearGradient
              colors={gradients.actionPink}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.progressBar}
            />
          </Animated.View>
        </View>
        <Text style={styles.loadingLabel}>{t('app.loading')}</Text>
      </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: spacing.xxxl * 1.5,
    paddingHorizontal: spacing.xxl,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxl,
  },
  glowRing: {
    position: 'absolute',
    width: 148,
    height: 148,
    borderRadius: 74,
    overflow: 'hidden',
  },
  glowGradient: {
    flex: 1,
  },
  logoBadge: {
    width: 108,
    height: 108,
    borderRadius: 32,
    overflow: 'hidden',
  },
  logoGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  gameName: {
    fontSize: 38,
    fontWeight: '900',
    color: palette.white,
    letterSpacing: 3,
    textAlign: 'center',
  },
  tagline: {
    ...typography.body,
    color: palette.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },
  creditBlock: {
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.25)',
  },
  creditText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.textSecondary,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: spacing.md,
  },
  progressTrack: {
    width: '68%',
    height: 6,
    borderRadius: radius.full,
    backgroundColor: palette.surface,
    overflow: 'hidden',
  },
  progressBarWrap: {
    height: '100%',
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressBar: {
    flex: 1,
  },
  loadingLabel: {
    ...typography.caption,
    color: palette.textMuted,
  },
});
