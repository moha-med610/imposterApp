import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nManager } from 'react-native';

import en from './en.json';
import arEG from './ar-EG.json';

export type SupportedLanguage = 'en' | 'ar-EG';

export const LANGUAGE_STORAGE_KEY = '@spy_party_language';

export const resources = {
  en: { translation: en },
  'ar-EG': { translation: arEG },
} as const;

export function detectDeviceLanguage(): SupportedLanguage {
  const locales = Localization.getLocales();
  const primary = locales[0]?.languageCode ?? 'en';
  return primary.startsWith('ar') ? 'ar-EG' : 'en';
}

export async function initLocalization(): Promise<SupportedLanguage> {
  let lang: SupportedLanguage = detectDeviceLanguage();

  try {
    const saved = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar-EG') {
      lang = saved;
    }
  } catch {
    // Fallback to device language if storage read fails
  }

  const isRTL = lang === 'ar-EG';
  if (I18nManager.isRTL !== isRTL) {
    I18nManager.allowRTL(isRTL);
    I18nManager.forceRTL(isRTL);
  }

  if (!i18n.isInitialized) {
    await i18n.use(initReactI18next).init({
      resources,
      lng: lang,
      fallbackLng: 'en',
      interpolation: {
        escapeValue: false,
      },
    });
  } else {
    await i18n.changeLanguage(lang);
  }

  return lang;
}

export async function changeAppLanguage(lang: SupportedLanguage): Promise<void> {
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  const isRTL = lang === 'ar-EG';
  I18nManager.allowRTL(isRTL);
  I18nManager.forceRTL(isRTL);
  await i18n.changeLanguage(lang);
}

export default i18n;
