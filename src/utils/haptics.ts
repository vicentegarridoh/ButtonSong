import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function triggerPadHaptic(enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;

  if (Platform.OS === 'android') {
    Haptics.performAndroidHapticsAsync(
      Haptics.AndroidHaptics.Virtual_Key
    ).catch(() => {});
    return;
  }

  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
