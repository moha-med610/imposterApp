import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Globe, Smartphone, Volume2 } from 'lucide-react-native';
import { AppBackground, GlassCard } from '@/components/ui';
import { SupportedLanguage } from '@/localization/i18n';
import { authService } from '@/services/supabase/authService';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { palette, radius, spacing, typography } from '@/theme';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.language);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const toggleSound = useSettingsStore((s) => s.toggleSound);
  const toggleHaptics = useSettingsStore((s) => s.toggleHaptics);
  const user = useAuthStore((s) => s.user);

  const handleLanguageSwitch = async (lang: SupportedLanguage) => {
    await setLanguage(lang);
    if (user) {
      await authService.updateLanguagePreference(user.id, lang);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <Text style={styles.pageTitle}>{t('settings.title')}</Text>

          {/* Language Switcher */}
          <GlassCard style={styles.card}>
            <View style={styles.rowHeader}>
              <Globe size={20} color={palette.primaryPurple} />
              <Text style={styles.cardTitle}>{t('settings.language')}</Text>
            </View>

            <View style={styles.langButtons}>
              {(
                [
                  { code: 'ar-EG', label: t('onboarding.arabicEgyptian') },
                  { code: 'en', label: t('onboarding.english') },
                ] as const
              ).map((item) => {
                const active = language === item.code;
                return (
                  <Pressable
                    key={item.code}
                    onPress={() => handleLanguageSwitch(item.code)}
                    style={[styles.langBtn, active && styles.langBtnActive]}
                  >
                    <Text
                      style={[
                        styles.langBtnText,
                        active && styles.langBtnTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </GlassCard>

          {/* Sound & Haptics */}
          <GlassCard style={styles.card}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLabelWrap}>
                <Volume2 size={20} color={palette.mintGreen} />
                <Text style={styles.toggleLabel}>
                  {t('settings.soundEffects')}
                </Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={toggleSound}
                trackColor={{
                  false: palette.backgroundDeep,
                  true: palette.primaryPurple,
                }}
                thumbColor={palette.white}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.toggleRow}>
              <View style={styles.toggleLabelWrap}>
                <Smartphone size={20} color={palette.sunnyYellow} />
                <Text style={styles.toggleLabel}>
                  {t('settings.vibration')}
                </Text>
              </View>
              <Switch
                value={hapticsEnabled}
                onValueChange={toggleHaptics}
                trackColor={{
                  false: palette.backgroundDeep,
                  true: palette.primaryPurple,
                }}
                thumbColor={palette.white}
              />
            </View>
          </GlassCard>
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
  card: {
    gap: spacing.lg,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.h3,
    color: palette.white,
  },
  langButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  langBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: palette.backgroundDeep,
    borderWidth: 1.5,
    borderColor: palette.border,
    alignItems: 'center',
  },
  langBtnActive: {
    borderColor: palette.primaryPurple,
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
  },
  langBtnText: {
    ...typography.bodyBold,
    color: palette.textSecondary,
  },
  langBtnTextActive: {
    color: palette.white,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  toggleLabel: {
    ...typography.body,
    color: palette.white,
  },
  divider: {
    height: 1,
    backgroundColor: palette.border,
  },
});
