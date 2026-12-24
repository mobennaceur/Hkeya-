import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Retour tactile : discret, réservé aux gestes qui comptent. Sans effet là où l'appareil ne vibre pas. */
const run = (fn: () => Promise<void>) => {
  if (Platform.OS !== 'web') fn().catch(() => undefined);
};

export const haptics = {
  select: () => run(() => Haptics.selectionAsync()),
  press: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  door: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
