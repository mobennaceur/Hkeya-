import { useRef, useState } from 'react';
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Platform,
  View,
  type ViewInstance,
} from 'react-native';

import { directionProps } from '@/i18n';

import { makeStyles } from '../theme';
import { space, TOUCH } from '../tokens';

interface ScrubberProps {
  value: number;
  max: number;
  /** Pas des flèches du clavier et du lecteur d'écran. */
  step: number;
  label: string;
  valueText: string;
  onSeek: (value: number) => void;
  /** Valeur survolée pendant le geste, pour afficher l'heure visée avant de lâcher. */
  onPreview?: (value: number | null) => void;
}

/**
 * Curseur de lecture. Il va toujours de gauche à droite, même en arabe : c'est le sens du temps sur un lecteur,
 * comme sur les commandes de musique de tous les téléphones.
 */
export function Scrubber({ value, max, step, label, valueText, onSeek, onPreview }: ScrubberProps) {
  const styles = useStyles();
  const frame = useRef({ x: 0, width: 1 });
  const track = useRef<ViewInstance>(null);
  const [drag, setDrag] = useState<number | null>(null);
  /** Choisi au clavier, sur le web. */
  const [focused, setFocused] = useState(false);

  const clamp = (v: number) => Math.min(max, Math.max(0, v));
  const at = (event: GestureResponderEvent) =>
    clamp(((event.nativeEvent.pageX - frame.current.x) / frame.current.width) * max);
  const move = (event: GestureResponderEvent) => {
    const next = at(event);
    setDrag(next);
    onPreview?.(next);
  };
  const end = (commit: boolean) => {
    if (commit && drag !== null) onSeek(drag);
    setDrag(null);
    onPreview?.(null);
  };
  const measure = (event?: LayoutChangeEvent) => {
    if (event) frame.current.width = event.nativeEvent.layout.width || 1;
    track.current?.measureInWindow((x, _y, width) => {
      frame.current = { x, width: width || 1 };
    });
  };
  const nudge = (delta: number) => onSeek(clamp(value + delta));

  const shown = max > 0 ? ((drag ?? value) / max) * 100 : 0;
  return (
    <View
      ref={track}
      {...directionProps('ltr')}
      onLayout={measure}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      aria-valuetext={valueText}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e: AccessibilityActionEvent) =>
        nudge(e.nativeEvent.actionName === 'increment' ? step : -step)
      }
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        measure();
        move(e);
      }}
      onResponderMove={move}
      onResponderRelease={() => end(true)}
      onResponderTerminate={() => end(false)}
      {...(Platform.OS === 'web'
        ? keyboard(
            nudge,
            step,
            () => onSeek(0),
            () => onSeek(max),
            setFocused,
          )
        : null)}
      style={[styles.hit, Platform.OS === 'web' && webHit]}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${shown}%` }]} />
      </View>
      <View
        style={[styles.knob, { start: `${shown}%` }, drag !== null && styles.knobActive, focused && styles.knobFocused]}
      />
    </View>
  );
}

const keyboard = (
  nudge: (d: number) => void,
  step: number,
  home: () => void,
  end: () => void,
  focus: (visible: boolean) => void,
) =>
  ({
    tabIndex: 0,
    onFocus: (event: { target: { matches: (selector: string) => boolean } }) =>
      focus(event.target.matches(':focus-visible')),
    onBlur: () => focus(false),
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const run = {
        ArrowRight: () => nudge(step),
        ArrowUp: () => nudge(step),
        ArrowLeft: () => nudge(-step),
        ArrowDown: () => nudge(-step),
        Home: home,
        End: end,
      }[event.key];
      if (!run) return;
      event.preventDefault();
      // Pris au doigt puis poursuivi aux flèches : le bouton se cerne à la première.
      focus(true);
      run();
    },
  }) as object;

/** Le cadre du navigateur barrerait les minutes écrites juste dessous : au clavier, c'est le bouton qui se cerne. */
const webHit = { outlineStyle: 'none' } as object;

const KNOB = 16;

const useStyles = makeStyles((c) => ({
  hit: { height: TOUCH - 8, justifyContent: 'center', direction: 'ltr', marginHorizontal: space.xs },
  track: { height: 4, borderRadius: 2, backgroundColor: c.line, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: c.text },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    marginStart: -KNOB / 2,
    borderRadius: KNOB / 2,
    backgroundColor: c.text,
  },
  knobActive: { transform: [{ scale: 1.25 }] },
  knobFocused: { boxShadow: `0 0 0 3px ${c.background}, 0 0 0 5px ${c.text}` },
}));
