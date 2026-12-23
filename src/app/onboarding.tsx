import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Check, Globe } from 'lucide-react-native';
import { AppBackground, GlassCard, GradientButton } from '@/components/ui';
import { SupportedLanguage } from '@/localization/i18n';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { gradients, palette, radius, spacing, typography } from '@/theme';

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding);
  const session = useAuthStore((s) => s.session);

  const handleSelectLanguage = async (lang: SupportedLanguage) => {
    await setLanguage(lang);
  };

  const handleContinue = async () => {
    await completeOnboarding();
    if (session) {
      router.replace('/(tabs)');
    } else {
      router.replace('/(auth)');
    }
  };

  const options: { code: SupportedLanguage; label: string; flag: string; hint: string }[] = [
    {
      code: 'ar-EG',
      label: t('onboarding.arabicEgyptian'),
      flag: '🇪🇬',
      hint: 'اتكلم بالمصري والعب مع الشلة',
    },
    {
      code: 'en',
      label: t('onboarding.english'),
      flag: '🇬🇧',
      hint: 'Play in fluent English (LTR)',
    },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.header}>
            <LinearGradient
              colors={gradients.primary}
              style={styles.iconCircle}
            >
              <Globe size={34} color={palette.white} />
            </LinearGradient>
            <Text style={styles.title}>{t('onboarding.chooseLanguage')}</Text>
            <Text style={styles.subtitle}>{t('onboarding.languageSubtitle')}</Text>
          </View>

          <View style={styles.cards}>
            {options.map((item) => {
              const selected = language === item.code;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => handleSelectLanguage(item.code)}
                >
                  <GlassCard
                    elevated={selected}
                    style={[
                      styles.langCard,
                      selected && styles.langCardSelected,
                    ]}
                  >
                    <View style={styles.langRow}>
                      <Text style={styles.flag}>{item.flag}</Text>
                      <View style={styles.langText}>
                        <Text style={styles.langLabel}>{item.label}</Text>
                        <Text style={styles.langHint}>{item.hint}</Text>
                      </View>
                      <View
                        style={[
                          styles.checkCircle,
                          selected && styles.checkCircleActive,
                        ]}
                      >
                        {selected ? (
                          <Check size={16} color={palette.white} strokeWidth={3} />
                        ) : null}
                      </View>
                    </View>
                  </GlassCard>
                </Pressable>
              );
            })}
          </View>

          <GradientButton
            title={t('onboarding.continue')}
            onPress={handleContinue}
            colors={gradients.actionPink}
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
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.xxl,
  },
  header: {
    alignItems: 'center',
    marginTop: spacing.xxxl,
    gap: spacing.md,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.h1,
    color: palette.white,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: palette.textSecondary,
    textAlign: 'center',
  },
  cards: {
    gap: spacing.lg,
  },
  langCard: {
    borderWidth: 2,
    borderColor: palette.border,
  },
  langCardSelected: {
    borderColor: palette.primaryPurple,
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  flag: {
    fontSize: 34,
  },
  langText: {
    flex: 1,
    gap: 2,
  },
  langLabel: {
    ...typography.h3,
    color: palette.white,
  },
  langHint: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: palette.borderBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: palette.primaryPurple,
    borderColor: palette.primaryPurple,
  },
});
