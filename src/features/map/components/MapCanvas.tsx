import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, View, type ViewInstance } from 'react-native';
import Svg from 'react-native-svg';

import { IconButton, Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { useReducedMotion } from '@/design-system/motion';
import { makeStyles, useColors } from '@/design-system/theme';
import { motion, radius, space } from '@/design-system/tokens';
import { directionProps, useI18n } from '@/i18n';
import type { Place, Point, RegionCode } from '@/lib/domain';

import {
  between,
  type Camera,
  cluster,
  COUNTRY,
  fit,
  hold,
  type Margins,
  project,
  type Size,
  toScreen,
  type XY,
  zoomAt,
} from '../camera';

import { Land } from './Land';

interface MapCanvasProps {
  places: readonly Place[];
  picked: string | null;
  onPick: (id: string | null) => void;
  /** Gouvernorat filtré, mis en valeur. */
  region: RegionCode | null;
  origin: Point;
  margins: Margins;
}

const PIN = 32;
/** Au-delà de cette distance, un appui devient un déplacement. */
const SLOP = 7;
/** Assez près pour écrire les noms. */
const NAMED = 3.2;

interface Touch {
  readonly camera: Camera;
  readonly at: XY;
  readonly spread: number;
  moved: boolean;
}

const pointsOf = (event: GestureResponderEvent) => {
  const { touches, pageX, pageY } = event.nativeEvent;
  return touches.length ? touches.map((t) => ({ x: t.pageX, y: t.pageY })) : [{ x: pageX, y: pageY }];
};
const middle = (points: readonly XY[]): XY => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});
const spreadOf = ([a, b]: readonly XY[]) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0);

/** Carte dessinée, sans serveur ni réseau : on la déplace, on l'approche, on touche un repère. */
export function MapCanvas({ places, picked, onPick, region, origin, margins }: MapCanvasProps) {
  const styles = useStyles();
  const colors = useColors();
  const { t, of } = useI18n();
  const reduced = useReducedMotion();
  const root = useRef<ViewInstance>(null);
  const [size, setSize] = useState<Size | null>(null);
  /** Cadre choisi par la personne. Tant qu'elle n'a rien touché, la carte montre celui des filtres. */
  const [chosen, setCamera] = useState<Camera | null>(null);
  const touch = useRef<Touch | null>(null);
  /** À la souris, un repère suit le pointeur : le navigateur croit alors qu'on a cliqué dessus. */
  const dragged = useRef(false);
  const flight = useRef<number | null>(null);
  const corner = useRef<XY>({ x: 0, y: 0 });

  const { top, bottom, side } = margins;
  const whole = useMemo(() => (size ? fit(COUNTRY, size, { top, bottom, side }) : null), [bottom, side, size, top]);
  const pins = useMemo(() => places.map((place) => ({ ...project(place), id: place.id, place })), [places]);

  // Ce qui reste après les filtres tient dans le cadre. Trop de repères : le pays entier.
  const wanted = useMemo(() => {
    if (!size || !whole) return null;
    if (!places.length || places.length > 20) return whole;
    // Un point seul n'a pas d'étendue : on lui donne une trentaine de kilomètres.
    const around = places.map(project).flatMap(({ x, y }) => [
      { x: x - 16, y: y - 16 },
      { x: x + 16, y: y + 16 },
    ]);
    return hold(fit(around, size, { top, bottom, side }), whole.k);
  }, [bottom, places, side, size, top, whole]);
  const camera = chosen ?? wanted;

  const land = () => {
    if (flight.current !== null) cancelAnimationFrame(flight.current);
    flight.current = null;
  };
  /** Mouvement court vers un nouveau cadre. Sans mouvement si le téléphone le demande. */
  const fly = (to: Camera, from = camera) => {
    land();
    if (reduced || !from) return setCamera(to);
    const start = performance.now();
    const step = (now: number) => {
      const done = Math.min(1, (now - start) / motion.calm);
      setCamera(between(from, to, 1 - (1 - done) ** 3));
      flight.current = done < 1 ? requestAnimationFrame(step) : null;
    };
    flight.current = requestAnimationFrame(step);
  };
  useEffect(() => land, []);

  // Un filtre change : la carte se déplace vers son nouveau cadre au lieu d'y sauter.
  const before = useRef<Camera | null>(null);
  const framed = useEffectEvent((to: Camera) => {
    if (before.current && before.current !== to) fly(to, chosen ?? before.current);
    before.current = to;
  });
  useEffect(() => {
    if (wanted) framed(wanted);
  }, [wanted]);

  // Molette et pavé tactile, sur un ordinateur.
  const zoomBy = (factor: number, at?: XY) => {
    if (!size || !whole || !camera) return;
    setCamera(hold(zoomAt(camera, factor, at ?? { x: size.width / 2, y: size.height / 2 }, size, whole.k), whole.k));
  };
  const wheel = useEffectEvent(zoomBy);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = root.current as unknown as HTMLElement;
    const turn = (event: WheelEvent) => {
      event.preventDefault();
      const box = node.getBoundingClientRect();
      wheel(Math.exp(-event.deltaY / 300), { x: event.clientX - box.left, y: event.clientY - box.top });
    };
    node.addEventListener('wheel', turn, { passive: false });
    return () => node.removeEventListener('wheel', turn);
  }, []);

  const begin = (event: GestureResponderEvent) => {
    if (!camera) return;
    land();
    const points = pointsOf(event);
    touch.current = {
      camera,
      at: middle(points),
      spread: spreadOf(points),
      moved: touch.current?.moved ?? false,
    };
  };
  const move = (event: GestureResponderEvent) => {
    const start = touch.current;
    if (!start || !size || !whole) return;
    const points = pointsOf(event);
    // Un doigt posé ou levé en route : on repart de là.
    if (points.length > 1 !== start.spread > 0) return begin(event);
    const at = middle(points);
    const [dx, dy] = [at.x - start.at.x, at.y - start.at.y];
    if (!start.moved && points.length < 2 && Math.hypot(dx, dy) < SLOP) return;
    start.moved = true;
    dragged.current = true;
    const from = { x: start.at.x - corner.current.x, y: start.at.y - corner.current.y };
    const scaled =
      start.spread > 0 ? zoomAt(start.camera, spreadOf(points) / start.spread, from, size, whole.k) : start.camera;
    setCamera(hold({ ...scaled, x: scaled.x - dx / scaled.k, y: scaled.y - dy / scaled.k }, whole.k));
  };
  const end = () => {
    if (touch.current && !touch.current.moved) onPick(null);
    touch.current = null;
  };

  const groups = camera ? cluster(pins, camera.k, PIN + 4, picked) : [];
  const start = project(origin);
  const named = camera !== null && camera.k >= NAMED;
  const pickedRegion = useMemo(() => (region ? new Set([region]) : undefined), [region]);

  return (
    <View
      ref={root}
      {...directionProps('ltr')}
      role="group"
      aria-label={t.map.label}
      style={[styles.sea, Platform.OS === 'web' && untouched]}
      onLayout={({ nativeEvent: { layout } }) => {
        setSize({ width: layout.width, height: layout.height });
        root.current?.measureInWindow((x, y) => {
          corner.current = { x, y };
        });
      }}
      // Un appui sur un repère lui revient ; dès que le doigt glisse, la carte prend la main.
      onStartShouldSetResponderCapture={(event) => {
        touch.current = null;
        dragged.current = false;
        begin(event);
        return event.nativeEvent.touches.length > 1;
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={(event) => {
        const start = touch.current;
        if (!start) return false;
        const at = middle(pointsOf(event));
        return event.nativeEvent.touches.length > 1 || Math.hypot(at.x - start.at.x, at.y - start.at.y) >= SLOP;
      }}
      onResponderMove={move}
      onResponderRelease={end}
      onResponderTerminate={() => {
        touch.current = null;
      }}
    >
      {size && camera ? (
        <>
          <Svg
            width={size.width}
            height={size.height}
            viewBox={`${camera.x - size.width / 2 / camera.k} ${camera.y - size.height / 2 / camera.k} ${size.width / camera.k} ${size.height / camera.k}`}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
            aria-hidden
          >
            <Land picked={pickedRegion} />
          </Svg>
          <View pointerEvents="none" style={[styles.origin, at(toScreen(start, camera, size), 16)]} />
          {groups.map((group) => {
            const { x, y } = toScreen(group, camera, size);
            if (x < -PIN || y < -PIN || x > size.width + PIN || y > size.height + PIN) return null;
            const first = group.items[0]!;
            if (group.items.length > 1)
              return (
                <Touchable
                  key={`g-${first.id}`}
                  label={t.facts.places(group.items.length)}
                  feedback="select"
                  hitSlop={6}
                  onPress={() =>
                    dragged.current ||
                    fly(
                      hold(fit(group.items, size, { top: top + 40, bottom: bottom + 40, side: 70 }, CLOSER), whole!.k),
                    )
                  }
                  style={[styles.pin, styles.group, at({ x, y }, 38)]}
                >
                  <Text variant="smallStrong" color="onPrimary" align="center" maxScale={1} maxFontSizeMultiplier={1.1}>
                    {group.items.length}
                  </Text>
                </Touchable>
              );
            const on = first.id === picked;
            return (
              <Touchable
                key={first.id}
                label={t.map.pin(of(first.place).name)}
                aria-pressed={on}
                feedback="select"
                hitSlop={6}
                onPress={() => dragged.current || onPick(on ? null : first.id)}
                style={[styles.pin, on && styles.picked, at({ x, y }, on ? 46 : PIN)]}
              >
                <Icon name={first.place.kinds[0]!} size={on ? 24 : 18} color={on ? colors.onWarm : colors.onPin} />
                {named && !on ? (
                  <View pointerEvents="none" style={styles.name}>
                    <Text
                      variant="small"
                      color="title"
                      align="center"
                      numberOfLines={2}
                      maxScale={1}
                      style={styles.nameText}
                    >
                      {of(first.place).name}
                    </Text>
                  </View>
                ) : null}
              </Touchable>
            );
          })}
        </>
      ) : null}
      <View style={[styles.zoom, { bottom: bottom + space.md }]}>
        <IconButton
          icon="plus"
          size={22}
          label={t.map.zoomIn}
          onPress={() => camera && whole && fly(hold({ ...camera, k: camera.k * 2 }, whole.k))}
        />
        <IconButton
          icon="minus"
          size={22}
          label={t.map.zoomOut}
          onPress={() =>
            camera && whole && fly(camera.k / 2 <= whole.k ? whole : hold({ ...camera, k: camera.k / 2 }, whole.k))
          }
        />
      </View>
    </View>
  );
}

const CLOSER = 24;
/** Centre un élément rond sur un point de l'écran. La carte ne se retourne pas en arabe : on place depuis la gauche. */
const at = ({ x, y }: XY, side: number) => ({
  transform: [{ translateX: x - side / 2 }, { translateY: y - side / 2 }],
  width: side,
  height: side,
  borderRadius: side / 2,
});
/** Le navigateur laisse la carte gérer ses gestes : ni défilement, ni agrandissement de la page. */
const untouched = { touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object;

const useStyles = makeStyles((c) => ({
  sea: { flex: 1, backgroundColor: c.sea, overflow: 'hidden', direction: 'ltr' },
  origin: { position: 'absolute', top: 0, start: 0, backgroundColor: c.accent, borderWidth: 3, borderColor: c.surface },
  pin: {
    position: 'absolute',
    top: 0,
    start: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.pin,
    borderWidth: 2,
    borderColor: c.coast,
  },
  group: { backgroundColor: c.primary },
  picked: { backgroundColor: c.warm, zIndex: 2, boxShadow: `0 4px 12px ${c.shadow}` },
  name: { position: 'absolute', top: PIN - 1, width: 120, alignItems: 'center' },
  nameText: { textShadowColor: c.land, textShadowRadius: 6 },
  zoom: {
    position: 'absolute',
    end: space.lg,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    boxShadow: `0 4px 12px ${c.shadow}`,
  },
}));
