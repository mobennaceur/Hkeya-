import { memo, useEffect } from 'react';
import { type DimensionValue, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { enterTo, useReducedMotion } from '../motion';
import { useColors } from '../theme';
import { type Colors, motion, radius as radii } from '../tokens';

import { layersAt, paintedCount, resolveTile } from './glaze.ts';
import { type MotifName, piecesOf } from './motifs.ts';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

interface TileProps {
  motif: MotifName;
  seed: number;
  size: DimensionValue;
  /** Part déjà émaillée, de 0 à 1. Le reste apparaît en terre cuite. */
  progress?: number;
  rounded?: number;
}

/** Un carreau seul dont l'émail a la couleur de la page perdrait son bord : un filet le retient. Sur un mur, le joint suffit. */
const edgeOf = (ground: string, colors: Colors, rounded: number) =>
  rounded > 0 && ground === colors.background ? { borderWidth: 1, borderColor: colors.line } : null;

/** Carreau d'une histoire : trois ou quatre chemins à dessiner, quelle que soit la richesse du motif. */
export const Tile = memo(function Tile({ motif, seed, size, progress = 1, rounded = radii.tile }: TileProps) {
  const colors = useColors();
  const { glaze } = resolveTile({ motif, seed });
  const { painted, bare } = layersAt({ motif, seed }, progress);
  const complete = progress >= 1;
  return (
    <View style={[styles.frame, { width: size, borderRadius: rounded }, edgeOf(glaze[0], colors, rounded)]}>
      <Svg width="100%" height="100%" viewBox="0 0 120 120" aria-hidden>
        <Rect width={120} height={120} fill={complete ? glaze[0] : colors.biscuit} />
        {bare ? <Path d={bare} fill="none" stroke={colors.biscuitLine} strokeWidth={0.9} /> : null}
        {painted.map(({ role, d }) => (
          <Path key={role} d={d} fill={glaze[role]} />
        ))}
      </Svg>
    </View>
  );
});

/** Carreau qui se peint pendant l'écoute. Seule la pièce en cours s'anime ; les autres sont fondues en quatre chemins. */
export function PaintingTile({ motif, seed, size, progress, rounded = radii.tile }: TileProps & { progress: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const { glaze, pieces } = resolveTile({ motif, seed });
  const count = paintedCount(pieces.length, progress);
  const complete = count >= pieces.length;
  const settled = layersAt({ motif, seed }, complete ? 1 : Math.max(0, count - 1) / pieces.length + 1e-6);
  const fresh =
    !complete && count > 0 ? piecesOf(motif, Math.floor(Math.abs(Math.trunc(seed)) / 3) % 3)[count - 1] : undefined;

  return (
    <View style={[styles.frame, { width: size, borderRadius: rounded }, edgeOf(glaze[0], colors, rounded)]}>
      <Svg width="100%" height="100%" viewBox="0 0 120 120" aria-hidden>
        <Rect width={120} height={120} fill={colors.biscuit} />
        {settled.bare ? <Path d={settled.bare} fill="none" stroke={colors.biscuitLine} strokeWidth={0.9} /> : null}
        <Ground color={glaze[0]} visible={complete} animate={!reduced} />
        {settled.painted.map(({ role, d }) => (
          <Path key={role} d={d} fill={glaze[role]} />
        ))}
        {fresh ? <FreshPiece key={count} d={fresh.d} color={glaze[fresh.role]} animate={!reduced} /> : null}
      </Svg>
    </View>
  );
}

function FreshPiece({ d, color, animate }: { d: string; color: string; animate: boolean }) {
  const opacity = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    opacity.set(enterTo(1, motion.calm));
  }, [opacity]);
  const props = useAnimatedProps(() => ({ fillOpacity: opacity.get() }));
  return <AnimatedPath d={d} fill={color} animatedProps={props} />;
}

/** Dernière couche : le fond s'émaille quand l'histoire est finie. */
function Ground({ color, visible, animate }: { color: string; visible: boolean; animate: boolean }) {
  const opacity = useSharedValue(visible ? 1 : 0);
  useEffect(() => {
    opacity.set(animate ? enterTo(visible ? 1 : 0, motion.calm) : visible ? 1 : 0);
  }, [animate, opacity, visible]);
  const props = useAnimatedProps(() => ({ fillOpacity: opacity.get() }));
  return <AnimatedRect width={120} height={120} fill={color} animatedProps={props} />;
}

const styles = StyleSheet.create({ frame: { aspectRatio: 1, overflow: 'hidden' } });
