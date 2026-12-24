import { AccessibilityInfo } from 'react-native';
import { create } from 'zustand';

import type { IconName } from '../icons/paths';

export interface ToastMessage {
  id: number;
  text: string;
  icon?: IconName;
}

interface Toasts {
  current: ToastMessage | null;
  /** Emplacements montés, du plus ancien au plus récent. Seul le dernier affiche : une feuille ouverte passe devant l'écran. */
  hosts: readonly string[];
}

let next = 1;

export const useToast = create<Toasts>()(() => ({ current: null, hosts: [] }));

export const dismissToast = (id: number) => useToast.setState((s) => (s.current?.id === id ? { current: null } : {}));

/** Message bref, annoncé aussi aux lecteurs d'écran. Le dernier remplace le précédent. */
export function toast(text: string, icon?: IconName) {
  useToast.setState({ current: { id: next++, text, icon } });
  AccessibilityInfo.announceForAccessibility?.(text);
}
