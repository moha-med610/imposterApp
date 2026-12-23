import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Href, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import {
  HelpCircle,
  KeyRound,
  PlusCircle,
  Sparkles,
  Users,
  X,
} from 'lucide-react-native';
import {
  AppBackground,
  GlassCard,
  GradientButton,
  PlayerAvatar,
} from '@/components/ui';
import { categoryService } from '@/services/supabase/categoryService';
import { useAuthStore } from '@/store/authStore';
import { gradients, palette, radius, shadows, spacing, typography } from '@/theme';
import { Category } from '@/types/database';

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const profile = useAuthStore((s) => s.profile);
  const [howToOpen, setHowToOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  useEffect(() => {
    let mounted = true;
    categoryService
      .getActiveCategories()
      .then((data) => {
        if (mounted) setCategories(data);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingCategories(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const isArabic = i18n.language === 'ar-EG';
  const displayName = profile?.username ?? 'Agent';

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View style={styles.userRow}>
              <PlayerAvatar
                avatarUrl={profile?.avatar_url}
                size={52}
                online={true}
              />
              <View style={styles.userMeta}>
                <Text style={styles.greeting}>
                  {t('home.greeting', { name: displayName })}
                </Text>
                <Text style={styles.subGreeting}>{t('home.readyToPlay')}</Text>
              </View>
            </View>

            <Pressable
              onPress={() => setHowToOpen(true)}
              style={styles.helpButton}
            >
              <HelpCircle size={22} color={palette.sunnyYellow} />
            </Pressable>
          </View>

          {/* Primary Game Actions */}
          <View style={styles.actionsGrid}>
            <Pressable onPress={() => router.push('/room/create' as Href)}>
              <LinearGradient
                colors={gradients.primary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.heroCard, shadows.glowPurple]}
              >
                <View style={styles.heroIconWrap}>
                  <PlusCircle size={30} color={palette.white} />
                </View>
                <View style={styles.heroText}>
                  <Text style={styles.heroTitle}>{t('home.createRoom')}</Text>
                  <Text style={styles.heroDesc}>{t('home.createRoomDesc')}</Text>
                </View>
              </LinearGradient>
            </Pressable>

            <Pressable onPress={() => router.push('/room/join' as Href)}>
              <LinearGradient
                colors={gradients.actionPink}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.heroCard, shadows.glowPink]}
              >
                <View style={styles.heroIconWrap}>
                  <KeyRound size={30} color={palette.white} />
                </View>
                <View style={styles.heroText}>
                  <Text style={styles.heroTitle}>{t('home.joinRoom')}</Text>
                  <Text style={styles.heroDesc}>{t('home.joinRoomDesc')}</Text>
                </View>
              </LinearGradient>
            </Pressable>
          </View>

          {/* Play With Friends Banner */}
          <GlassCard elevated style={styles.friendsBanner}>
            <View style={styles.friendsRow}>
              <LinearGradient
                colors={gradients.actionOrange}
                style={styles.friendsIcon}
              >
                <Users size={24} color={palette.white} />
              </LinearGradient>
              <View style={styles.friendsText}>
                <Text style={styles.friendsTitle}>
                  {t('home.playWithFriends')}
                </Text>
                <Text style={styles.friendsSubtitle}>
                  {t('auth.welcomeSubtitle')}
                </Text>
              </View>
            </View>
          </GlassCard>

          {/* Categories Preview */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Sparkles size={18} color={palette.sunnyYellow} />
              <Text style={styles.sectionTitle}>
                {t('home.categoriesPreview')}
              </Text>
            </View>

            {loadingCategories ? (
              <ActivityIndicator color={palette.primaryPurple} />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoriesScroll}
              >
                {categories.map((cat) => (
                  <LinearGradient
                    key={cat.id}
                    colors={[cat.color_start, cat.color_end]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.categoryCard}
                  >
                    <Text style={styles.categoryEmoji}>{cat.icon}</Text>
                    <Text style={styles.categoryName} numberOfLines={2}>
                      {isArabic ? cat.name_ar : cat.name_en}
                    </Text>
                  </LinearGradient>
                ))}
              </ScrollView>
            )}
          </View>

          {/* How to Play Quick Button */}
          <GradientButton
            title={t('home.howToPlay')}
            variant="outline"
            onPress={() => setHowToOpen(true)}
            icon={<HelpCircle size={18} color={palette.sunnyYellow} />}
          />
        </ScrollView>

        {/* How to Play Modal */}
        <Modal
          visible={howToOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setHowToOpen(false)}
        >
          <View style={styles.modalOverlay}>
            <GlassCard elevated style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{t('howToPlay.title')}</Text>
                <Pressable
                  onPress={() => setHowToOpen(false)}
                  style={styles.closeBtn}
                >
                  <X size={20} color={palette.white} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.stepsList}
              >
                {[1, 2, 3, 4].map((step) => (
                  <View key={step} style={styles.stepItem}>
                    <Text style={styles.stepTitle}>
                      {t(`howToPlay.step${step}Title`)}
                    </Text>
                    <Text style={styles.stepDesc}>
                      {t(`howToPlay.step${step}Desc`)}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </GlassCard>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    padding: spacing.xl,
    gap: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  userMeta: {
    flex: 1,
    gap: 2,
  },
  greeting: {
    ...typography.h2,
    color: palette.white,
  },
  subGreeting: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  helpButton: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsGrid: {
    gap: spacing.lg,
  },
  heroCard: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    flex: 1,
    gap: 4,
  },
  heroTitle: {
    ...typography.h2,
    color: palette.white,
  },
  heroDesc: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  friendsBanner: {
    padding: spacing.lg,
  },
  friendsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  friendsIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendsText: {
    flex: 1,
    gap: 2,
  },
  friendsTitle: {
    ...typography.h3,
    color: palette.white,
  },
  friendsSubtitle: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  section: {
    gap: spacing.md,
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
  categoriesScroll: {
    gap: spacing.md,
  },
  categoryCard: {
    width: 124,
    height: 112,
    borderRadius: radius.lg,
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  categoryEmoji: {
    fontSize: 32,
  },
  categoryName: {
    ...typography.bodyBold,
    color: palette.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: palette.overlay,
    justifyContent: 'flex-end',
    padding: spacing.lg,
  },
  modalCard: {
    maxHeight: '75%',
    gap: spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...typography.h2,
    color: palette.white,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepsList: {
    gap: spacing.md,
  },
  stepItem: {
    backgroundColor: palette.backgroundDeep,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: palette.border,
    gap: 4,
  },
  stepTitle: {
    ...typography.bodyBold,
    color: palette.sunnyYellow,
  },
  stepDesc: {
    ...typography.caption,
    color: palette.textSecondary,
    lineHeight: 20,
  },
});
