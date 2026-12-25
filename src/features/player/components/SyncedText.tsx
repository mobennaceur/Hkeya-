import { useEffect, useRef } from 'react';
import { type LayoutChangeEvent, Platform, ScrollView, type ScrollViewInstance, View } from 'react-native';

import { Text, Touchable } from '@/design-system/components';
import { useReducedMotion } from '@/design-system/motion';
import { makeStyles } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import type { Segment } from '@/lib/domain';

/** Phrase en cours : la dernière dont la voix a commencé. */
export function activeIndex(segments: readonly Segment[], positionMs: number): number {
  let found = 0;
  for (let i = 0; i < segments.length; i++) if (segments[i]!.s <= positionMs + 120) found = i;
  return found;
}

/** Texte synchronisé : la phrase dite est claire, les autres s'effacent. Un appui sur une phrase y ramène la voix. */
export function SyncedText({
  segments,
  positionMs,
  onSeek,
}: {
  segments: readonly Segment[];
  positionMs: number;
  onSeek: (ms: number) => void;
}) {
  const styles = useStyles();
  const active = activeIndex(segments, positionMs);
  const reduced = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef<number[]>([]);
  const height = useRef(0);
  const touched = useRef(0);

  useEffect(() => {
    const top = tops.current[active];
    // La personne qui parcourt le texte garde la main pendant quelques secondes.
    if (top === undefined || Date.now() - touched.current < 4000) return;
    scroll.current?.scrollTo({ y: Math.max(0, top - height.current * 0.28), animated: !reduced });
  }, [active, reduced]);

  return (
    <ScrollView
      ref={scroll}
      style={styles.frame}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onLayout={(e: LayoutChangeEvent) => {
        height.current = e.nativeEvent.layout.height;
      }}
      onScrollBeginDrag={() => {
        touched.current = Date.now();
      }}
    >
      {segments.map((s, i) => (
        <View
          key={s.s}
          onLayout={(e) => {
            tops.current[i] = e.nativeEvent.layout.y;
          }}
        >
          <Touchable
            label={s.t}
            content={s.t}
            {...spokenNow(i === active)}
            onPress={() => onSeek(s.s)}
            style={styles.line}
          >
            <Text
              variant="reading"
              color={i === active ? 'text' : 'textFaint'}
              content
              ownDirection
              style={i === active ? undefined : styles.dim}
            >
              {s.t}
            </Text>
          </Touchable>
        </View>
      ))}
    </ScrollView>
  );
}

/** La phrase en cours est annoncée comme telle, pas seulement éclaircie. */
const spokenNow = (on: boolean): object =>
  Platform.OS === 'web' ? { 'aria-current': on } : { accessibilityState: { selected: on } };

const useStyles = makeStyles((c) => ({
  // Même filet qu'au-dessus des commandes : le texte qui défile passe sous un bord, il n'est pas coupé dans le vide.
  frame: { flex: 1, borderTopWidth: 1, borderTopColor: c.line },
  content: { paddingHorizontal: space.xxl, paddingTop: space.sm, paddingBottom: space.huge },
  line: { paddingVertical: space.sm },
  dim: { opacity: 0.8 },
}));
