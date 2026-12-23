import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Href, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react-native';
import {
  AppBackground,
  AppInput,
  GlassCard,
  GradientButton,
} from '@/components/ui';
import { categoryService } from '@/services/supabase/categoryService';
import { roomService } from '@/services/supabase/roomService';
import { useAuthStore } from '@/store/authStore';
import { gradients, palette, radius, spacing, typography } from '@/theme';
import { Category, CustomWord } from '@/types/database';

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (val: number) => void;
}

function NumberStepper({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: StepperProps) {
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <Pressable
          onPress={() => onChange(Math.max(min, value - step))}
          style={styles.stepBtn}
        >
          <Minus size={16} color={palette.white} />
        </Pressable>
        <Text style={styles.stepValue}>
          {value}
          {suffix}
        </Text>
        <Pressable
          onPress={() => onChange(Math.min(max, value + step))}
          style={styles.stepBtn}
        >
          <Plus size={16} color={palette.white} />
        </Pressable>
      </View>
    </View>
  );
}

export default function CreateRoomScreen() {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const isArabic = i18n.language === 'ar-EG';

  const [roomName, setRoomName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [minPlayers, setMinPlayers] = useState(3);
  const [roundsCount, setRoundsCount] = useState(3);
  const [turnDuration, setTurnDuration] = useState(45);
  const [votingDuration, setVotingDuration] = useState(45);
  const [spiesCount, setSpiesCount] = useState(1);
  const [allowLateJoin, setAllowLateJoin] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);

  const [customWordInput, setCustomWordInput] = useState('');
  const [customWords, setCustomWords] = useState<CustomWord[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCategories = async () => {
    setLoadingCats(true);
    setCatError(null);
    try {
      const cats = await categoryService.getActiveCategories();
      setCategories(cats);
      if (cats.length > 0 && selectedIds.length === 0) {
        setSelectedIds([cats[0].id]);
      } else if (cats.length === 0) {
        setCatError(
          'No categories found in Supabase. Make sure you ran 003_seed_categories_and_words.sql.'
        );
      }
    } catch (err) {
      setCatError(
        err instanceof Error ? err.message : 'Failed to load categories'
      );
    } finally {
      setLoadingCats(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const toggleCategory = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddCustomWord = () => {
    const trimmed = customWordInput.trim();
    if (!trimmed) return;
    setCustomWords((prev) => [
      ...prev,
      { word_en: trimmed, word_ar: trimmed },
    ]);
    setCustomWordInput('');
  };

  const handleRemoveCustomWord = (index: number) => {
    setCustomWords((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreate = async () => {
    setErrorMsg(null);
    if (!user) return;

    if (roomName.trim().length < 2) {
      setErrorMsg(t('room.errors.nameMin'));
      return;
    }
    if (selectedIds.length === 0) {
      setErrorMsg(t('room.errors.selectCategory'));
      return;
    }

    setSubmitting(true);
    try {
      const room = await roomService.createRoom({
        hostId: user.id,
        name: roomName,
        maxPlayers,
        minPlayers: Math.min(minPlayers, maxPlayers),
        roundsCount,
        turnDurationSec: turnDuration,
        votingDurationSec: votingDuration,
        spiesCount,
        allowLateJoin,
        selectedCategoryIds: selectedIds,
        customWords,
      });

      router.replace(`/room/${room.code}` as Href);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('room.errors.generic')
      );
    } finally {
      setSubmitting(false);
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
          <Text style={styles.pageTitle}>{t('room.createTitle')}</Text>
          <View style={styles.backBtnPlaceholder} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <GlassCard style={styles.card}>
            <AppInput
              label={t('room.roomName')}
              placeholder={t('room.roomNamePlaceholder')}
              value={roomName}
              onChangeText={setRoomName}
              leftIcon={<Users size={18} color={palette.primaryPurple} />}
            />
          </GlassCard>

          <GlassCard style={styles.card}>
            <NumberStepper
              label={t('room.maxPlayers')}
              value={maxPlayers}
              min={3}
              max={20}
              onChange={(val) => {
                setMaxPlayers(val);
                if (minPlayers > val) setMinPlayers(val);
              }}
            />
            <NumberStepper
              label={t('room.minPlayers')}
              value={minPlayers}
              min={3}
              max={maxPlayers}
              onChange={setMinPlayers}
            />
            <NumberStepper
              label={t('room.rounds')}
              value={roundsCount}
              min={1}
              max={20}
              onChange={setRoundsCount}
            />
            <NumberStepper
              label={t('room.turnDuration')}
              value={turnDuration}
              min={15}
              max={180}
              step={15}
              suffix="s"
              onChange={setTurnDuration}
            />
            <NumberStepper
              label={t('room.votingDuration')}
              value={votingDuration}
              min={15}
              max={180}
              step={15}
              suffix="s"
              onChange={setVotingDuration}
            />
            <NumberStepper
              label={t('room.spiesCount')}
              value={spiesCount}
              min={1}
              max={3}
              onChange={setSpiesCount}
            />

            <View style={styles.switchRow}>
              <Text style={styles.stepperLabel}>{t('room.allowLateJoin')}</Text>
              <Switch
                value={allowLateJoin}
                onValueChange={setAllowLateJoin}
                trackColor={{
                  false: palette.backgroundDeep,
                  true: palette.primaryPurple,
                }}
                thumbColor={palette.white}
              />
            </View>
          </GlassCard>

          {/* Categories Multi-Select */}
          <GlassCard style={styles.card}>
            <View style={styles.sectionHeader}>
              <Sparkles size={18} color={palette.sunnyYellow} />
              <Text style={styles.sectionTitle}>
                {t('room.selectCategories')}
              </Text>
            </View>

            {loadingCats ? (
              <ActivityIndicator color={palette.primaryPurple} />
            ) : catError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{catError}</Text>
                <Pressable onPress={loadCategories} style={styles.retryBtn}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.chipsWrap}>
                {categories.map((cat) => {
                  const active = selectedIds.includes(cat.id);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => toggleCategory(cat.id)}
                      style={[styles.catChip, active && styles.catChipActive]}
                    >
                      <Text style={styles.catEmoji}>{cat.icon}</Text>
                      <Text
                        style={[
                          styles.catText,
                          active && styles.catTextActive,
                        ]}
                      >
                        {isArabic ? cat.name_ar : cat.name_en}
                      </Text>
                      {active ? (
                        <Check size={14} color={palette.white} strokeWidth={3} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </GlassCard>

          {/* Custom Words (Optional) */}
          <GlassCard style={styles.card}>
            <Text style={styles.sectionTitle}>{t('room.customWords')}</Text>
            <View style={styles.customInputRow}>
              <View style={styles.customInputWrap}>
                <AppInput
                  placeholder={t('room.customWordPlaceholder')}
                  value={customWordInput}
                  onChangeText={setCustomWordInput}
                  onSubmitEditing={handleAddCustomWord}
                />
              </View>
              <Pressable onPress={handleAddCustomWord} style={styles.addBtn}>
                <Plus size={20} color={palette.white} />
              </Pressable>
            </View>

            {customWords.length > 0 ? (
              <View style={styles.chipsWrap}>
                {customWords.map((cw, idx) => (
                  <View key={`${cw.word_en}-${idx}`} style={styles.wordChip}>
                    <Text style={styles.wordChipText}>{cw.word_en}</Text>
                    <Pressable onPress={() => handleRemoveCustomWord(idx)}>
                      <X size={14} color={palette.textSecondary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </GlassCard>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <GradientButton
            title={t('room.createButton')}
            onPress={handleCreate}
            loading={submitting}
            colors={gradients.primary}
          />
        </ScrollView>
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
  scroll: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  card: {
    gap: spacing.lg,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperLabel: {
    ...typography.body,
    color: palette.white,
    flex: 1,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: palette.backgroundDeep,
    borderWidth: 1,
    borderColor: palette.borderBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    ...typography.bodyBold,
    color: palette.sunnyYellow,
    minWidth: 42,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: palette.white,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: palette.backgroundDeep,
    borderWidth: 1.5,
    borderColor: palette.border,
  },
  catChipActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
    borderColor: palette.primaryPurple,
  },
  catEmoji: {
    fontSize: 16,
  },
  catText: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '700',
  },
  catTextActive: {
    color: palette.white,
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  customInputWrap: {
    flex: 1,
  },
  addBtn: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: palette.primaryPurple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: palette.surfaceElevated,
  },
  wordChipText: {
    ...typography.caption,
    color: palette.white,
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
  retryBtn: {
    marginTop: spacing.sm,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: palette.surfaceElevated,
  },
  retryText: {
    ...typography.caption,
    color: palette.white,
    fontWeight: '700',
  },
});
