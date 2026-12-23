import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  changeAppLanguage,
  SupportedLanguage,
} from '@/localization/i18n';

const SOUND_KEY = '@spy_party_sound';
const HAPTICS_KEY = '@spy_party_haptics';
const ONBOARDED_KEY = '@spy_party_onboarded';

interface SettingsState {
  language: SupportedLanguage;
  isRTL: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  hasCompletedOnboarding: boolean;
  hydrated: boolean;

  hydrateSettings: (initialLang: SupportedLanguage) => Promise<void>;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  toggleSound: () => Promise<void>;
  toggleHaptics: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  language: 'en',
  isRTL: false,
  soundEnabled: true,
  hapticsEnabled: true,
  hasCompletedOnboarding: false,
  hydrated: false,

  hydrateSettings: async (initialLang) => {
    try {
      const [soundRaw, hapticsRaw, onboardedRaw] = await Promise.all([
        AsyncStorage.getItem(SOUND_KEY),
        AsyncStorage.getItem(HAPTICS_KEY),
        AsyncStorage.getItem(ONBOARDED_KEY),
      ]);

      set({
        language: initialLang,
        isRTL: initialLang === 'ar-EG',
        soundEnabled: soundRaw === null ? true : soundRaw === 'true',
        hapticsEnabled: hapticsRaw === null ? true : hapticsRaw === 'true',
        hasCompletedOnboarding: onboardedRaw === 'true',
        hydrated: true,
      });
    } catch {
      set({
        language: initialLang,
        isRTL: initialLang === 'ar-EG',
        hydrated: true,
      });
    }
  },

  setLanguage: async (lang) => {
    await changeAppLanguage(lang);
    set({
      language: lang,
      isRTL: lang === 'ar-EG',
    });
  },

  toggleSound: async () => {
    const next = !get().soundEnabled;
    set({ soundEnabled: next });
    await AsyncStorage.setItem(SOUND_KEY, String(next)).catch(() => {});
  },

  toggleHaptics: async () => {
    const next = !get().hapticsEnabled;
    set({ hapticsEnabled: next });
    await AsyncStorage.setItem(HAPTICS_KEY, String(next)).catch(() => {});
  },

  completeOnboarding: async () => {
    set({ hasCompletedOnboarding: true });
    await AsyncStorage.setItem(ONBOARDED_KEY, 'true').catch(() => {});
  },
}));
