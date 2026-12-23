import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Lock, Mail, Sparkles, User } from 'lucide-react-native';
import {
  AppBackground,
  AppInput,
  GlassCard,
  GradientButton,
  PlayerAvatar,
} from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import {
  avatarPresets,
  AvatarId,
  gradients,
  palette,
  radius,
  spacing,
  typography,
} from '@/theme';

type AuthMode = 'guest' | 'login' | 'register';

interface FormValues {
  username: string;
  email: string;
  password: string;
}

export default function AuthScreen() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<AuthMode>('guest');
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarId>('spy_purple');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const language = useSettingsStore((s) => s.language);
  const signInWithEmail = useAuthStore((s) => s.signInWithEmail);
  const signUpWithEmail = useAuthStore((s) => s.signUpWithEmail);
  const signInAsGuest = useAuthStore((s) => s.signInAsGuest);
  const loading = useAuthStore((s) => s.loading);

  const schema = useMemo(() => {
    const usernameRule = z
      .string()
      .trim()
      .min(3, t('auth.errors.usernameMin'))
      .max(20, t('auth.errors.usernameMax'));

    if (mode === 'guest') {
      return z.object({
        username: usernameRule,
        email: z.string(),
        password: z.string(),
      });
    }

    if (mode === 'login') {
      return z.object({
        username: z.string(),
        email: z.string().trim().email(t('auth.errors.invalidEmail')),
        password: z.string().min(6, t('auth.errors.passwordMin')),
      });
    }

    return z.object({
      username: usernameRule,
      email: z.string().trim().email(t('auth.errors.invalidEmail')),
      password: z.string().min(6, t('auth.errors.passwordMin')),
    });
  }, [mode, t]);

  const {
    control,
    handleSubmit,
    formState: { errors },
    clearErrors,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      username: '',
      email: '',
      password: '',
    },
  });

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    setSubmitError(null);
    clearErrors();
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      if (mode === 'guest') {
        await signInAsGuest({
          username: values.username,
          avatarUrl: selectedAvatar,
          preferredLanguage: language,
        });
      } else if (mode === 'login') {
        await signInWithEmail(values.email, values.password);
      } else {
        await signUpWithEmail({
          email: values.email,
          password: values.password,
          username: values.username,
          avatarUrl: selectedAvatar,
          preferredLanguage: language,
        });
      }
      router.replace('/(tabs)');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'MISSING_CONFIG') {
        setSubmitError(t('auth.errors.missingConfig'));
      } else if (msg.toLowerCase().includes('rate limit')) {
        setSubmitError(t('auth.errors.emailRateLimit'));
      } else {
        setSubmitError(msg || t('auth.errors.generic'));
      }
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.badge}>
                <Sparkles size={14} color={palette.sunnyYellow} />
                <Text style={styles.badgeText}>{t('app.name')}</Text>
              </View>
              <Text style={styles.title}>
                {mode === 'guest'
                  ? t('auth.guestTitle')
                  : t('auth.welcomeTitle')}
              </Text>
              <Text style={styles.subtitle}>
                {mode === 'guest'
                  ? t('auth.guestSubtitle')
                  : t('auth.welcomeSubtitle')}
              </Text>
            </View>

            {/* Mode Switcher */}
            <View style={styles.tabs}>
              {(
                [
                  { id: 'guest', label: t('auth.guestPlay') },
                  { id: 'login', label: t('auth.login') },
                  { id: 'register', label: t('auth.register') },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => handleModeChange(tab.id)}
                    style={[styles.tab, active && styles.tabActive]}
                  >
                    <Text
                      style={[styles.tabText, active && styles.tabTextActive]}
                      numberOfLines={1}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <GlassCard style={styles.card}>
              {/* Avatar Picker for Guest & Register */}
              {mode !== 'login' ? (
                <View style={styles.avatarSection}>
                  <Text style={styles.sectionLabel}>
                    {t('auth.chooseAvatar')}
                  </Text>
                  <View style={styles.avatarGrid}>
                    {avatarPresets.map((preset) => {
                      const active = selectedAvatar === preset.id;
                      return (
                        <Pressable
                          key={preset.id}
                          onPress={() => setSelectedAvatar(preset.id)}
                          style={[
                            styles.avatarOption,
                            active && styles.avatarOptionSelected,
                          ]}
                        >
                          <PlayerAvatar avatarUrl={preset.id} size={48} />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Form Fields */}
              <View style={styles.formFields}>
                {mode !== 'login' ? (
                  <Controller
                    control={control}
                    name="username"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <AppInput
                        label={t('auth.username')}
                        placeholder={t('auth.usernamePlaceholder')}
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        error={errors.username?.message}
                        autoCapitalize="none"
                        leftIcon={<User size={18} color={palette.primaryPurple} />}
                      />
                    )}
                  />
                ) : null}

                {mode !== 'guest' ? (
                  <>
                    <Controller
                      control={control}
                      name="email"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <AppInput
                          label={t('auth.email')}
                          placeholder={t('auth.emailPlaceholder')}
                          value={value}
                          onChangeText={onChange}
                          onBlur={onBlur}
                          error={errors.email?.message}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          leftIcon={
                            <Mail size={18} color={palette.electricBlue} />
                          }
                        />
                      )}
                    />

                    <Controller
                      control={control}
                      name="password"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <AppInput
                          label={t('auth.password')}
                          placeholder={t('auth.passwordPlaceholder')}
                          value={value}
                          onChangeText={onChange}
                          onBlur={onBlur}
                          error={errors.password?.message}
                          isPassword
                          leftIcon={<Lock size={18} color={palette.neonPink} />}
                        />
                      )}
                    />
                  </>
                ) : null}
              </View>

              {submitError ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorBannerText}>{submitError}</Text>
                </View>
              ) : null}

              <GradientButton
                title={
                  mode === 'guest'
                    ? t('auth.guestPlay')
                    : mode === 'login'
                      ? t('auth.login')
                      : t('auth.register')
                }
                onPress={handleSubmit(onSubmit)}
                loading={loading}
                colors={
                  mode === 'guest'
                    ? gradients.actionOrange
                    : mode === 'login'
                      ? gradients.primary
                      : gradients.actionPink
                }
              />
            </GlassCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    padding: spacing.xl,
    justifyContent: 'center',
    gap: spacing.xl,
  },
  header: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 217, 61, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 217, 61, 0.3)',
  },
  badgeText: {
    ...typography.label,
    color: palette.sunnyYellow,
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
    maxWidth: 320,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: palette.surface,
    padding: 4,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: palette.primaryPurple,
  },
  tabText: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '700',
  },
  tabTextActive: {
    color: palette.white,
  },
  card: {
    gap: spacing.xl,
  },
  avatarSection: {
    gap: spacing.md,
  },
  sectionLabel: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '700',
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  avatarOption: {
    padding: 4,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarOptionSelected: {
    borderColor: palette.sunnyYellow,
    backgroundColor: 'rgba(255, 217, 61, 0.12)',
  },
  formFields: {
    gap: spacing.md,
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 93, 115, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 93, 115, 0.4)',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorBannerText: {
    ...typography.caption,
    color: palette.danger,
    textAlign: 'center',
  },
});
