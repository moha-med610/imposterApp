import * as Haptics from 'expo-haptics';
import { useSettingsStore } from '@/store/settingsStore';

export const feedback = {
  tap() {
    if (!useSettingsStore.getState().hapticsEnabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },

  reveal() {
    if (!useSettingsStore.getState().hapticsEnabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },

  vote() {
    if (!useSettingsStore.getState().hapticsEnabled) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  },

  win() {
    if (!useSettingsStore.getState().hapticsEnabled) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  },

  alert() {
    if (!useSettingsStore.getState().hapticsEnabled) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {}
    );
  },
};
