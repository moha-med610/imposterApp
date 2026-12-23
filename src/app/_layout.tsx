import React, { useEffect, useState } from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initLocalization } from '@/localization/i18n';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { palette } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);
  const isRTL = useSettingsStore((s) => s.isRTL);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);

  useEffect(() => {
    let unsubscribeAuth: (() => void) | undefined;

    async function bootstrap() {
      const detectedLang = await initLocalization();
      await hydrateSettings(detectedLang);
      unsubscribeAuth = await initializeAuth();
      setReady(true);
      await SplashScreen.hideAsync().catch(() => {});
    }

    bootstrap();

    return () => {
      unsubscribeAuth?.();
    };
  }, [hydrateSettings, initializeAuth]);

  if (!ready) {
    return null;
  }

  return (
    <GestureHandlerRootView
      style={[
        styles.root,
        { direction: isRTL || I18nManager.isRTL ? 'rtl' : 'ltr' },
      ]}
    >
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: palette.background },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="room/create" />
          <Stack.Screen name="room/join" />
          <Stack.Screen name="room/[code]" />
          <Stack.Screen name="game/[roomId]" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.background,
  },
});
