import { type PropsWithChildren, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { directionProps, useI18n } from '@/i18n';

import { useReducedMotion } from '../motion';
import { makeStyles } from '../theme';
import { MAX_WIDTH, motion, radius, space } from '../tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';
import { ToastHost } from './ToastHost';

interface SheetProps {
  visible: boolean;
  title: string;
  /** Titre écrit par quelqu'un, ou nom d'un lieu : sa langue peut différer de celle de l'interface. */
  content?: boolean;
  onClose: () => void;
}

export interface SheetSteps<S extends string> {
  readonly visible: boolean;
  readonly step: S;
  open(step?: S): void;
  close(): void;
}

/**
 * Une feuille à plusieurs étapes : un menu, puis la question qu'il pose. Une seule fenêtre pour toutes,
 * car iOS refuse d'en ouvrir une seconde pendant que la première se ferme.
 */
export function useSheetSteps<S extends string>(first: S): SheetSteps<S> {
  const [state, setState] = useState({ visible: false, step: first });
  return {
    ...state,
    open: (step: S = first) => setState({ visible: true, step }),
    /** L'étape reste en place pendant que la feuille redescend. */
    close: () => setState((s) => ({ ...s, visible: false })),
  };
}

/** Feuille qui monte du bas : choix, menus et confirmations. Se ferme par le fond, la croix, Échap ou le geste retour. */
export function Sheet({ visible, title, content, onClose, children }: PropsWithChildren<SheetProps>) {
  const styles = useStyles();
  const { t, direction } = useI18n();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  // La feuille reste montée le temps de redescendre.
  const [mounted, setMounted] = useState(visible);
  const shown = useSharedValue(0);
  if (visible && !mounted) setMounted(true);

  // Nouvelle étape dans la même feuille : le lecteur d'écran entend le nouveau titre.
  const announced = useRef(title);
  useEffect(() => {
    if (visible && announced.current !== title) AccessibilityInfo.announceForAccessibility(title);
    announced.current = title;
  }, [title, visible]);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      shown.set(withTiming(1, { duration: reduced ? 0 : motion.calm, easing: Easing.bezier(...motion.enter) }));
    } else {
      shown.set(
        withTiming(0, { duration: reduced ? 0 : motion.base, easing: Easing.bezier(...motion.exit) }, (finished) => {
          if (finished) runOnJS(setMounted)(false);
        }),
      );
    }
  }, [mounted, reduced, shown, visible]);

  const backdrop = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const panel = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(shown.get(), [0, 1], [height * 0.6, 0]) }],
  }));

  if (!mounted) return null;
  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View {...directionProps(direction)} style={[styles.root, { direction }]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, backdrop]}>
          {/* La croix porte déjà « Fermer » : inutile de l'annoncer deux fois. */}
          <Pressable style={styles.fill} onPress={onClose} aria-hidden tabIndex={-1} />
        </Animated.View>
        <KeyboardAvoidingView behavior="padding" style={styles.anchor} pointerEvents="box-none">
          <Animated.View
            role="dialog"
            aria-modal
            aria-label={title}
            accessibilityViewIsModal
            style={[styles.panel, { maxHeight: height * 0.86 }, panel]}
          >
            <View style={styles.head}>
              <Text variant="heading" accessibilityRole="header" content={content} style={styles.title}>
                {title}
              </Text>
              <IconButton icon="close" label={t.actions.close} onPress={onClose} />
            </View>
            {/* La marge du bas est dans la liste : une longue liste descend jusqu'au bord au lieu de s'arrêter en l'air. */}
            <ScrollView
              key={title}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xxl }]}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
        {/* Une fenêtre modale couvre le reste de l'application, messages compris. Sur iOS, ils ont déjà la leur. */}
        {Platform.OS === 'ios' ? null : <ToastHost />}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1 },
  fill: { flex: 1 },
  scrim: { backgroundColor: c.scrim },
  anchor: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  panel: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    backgroundColor: c.background,
    borderTopStartRadius: radius.sheet,
    borderTopEndRadius: radius.sheet,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingStart: space.xxl,
    paddingEnd: space.sm,
    paddingTop: space.md,
  },
  title: { flex: 1 },
  body: { paddingHorizontal: space.xxl, paddingTop: space.sm, gap: space.md },
}));
