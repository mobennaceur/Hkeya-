import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Plate, Skeleton, Text, Touchable } from '@/design-system/components';
import { Tile } from '@/design-system/tile/Tile';
import { radius, space } from '@/design-system/tokens';
import { playOrToggle, usePlayer } from '@/features/player/store';
import { useListenLabel } from '@/features/player/useListenLabel';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

import { TileBand, useThird } from './TileBand';

/** Un carreau du pan de mur, qui ouvre son histoire. */
export function TileLink({ story }: { story: Story }) {
  const { t, join } = useI18n();
  return (
    <Touchable
      accessibilityRole="link"
      label={join(story.title, t.story.by(story.teller.name))}
      content={story.title}
      onPress={() => router.navigate({ pathname: '/story/[id]', params: { id: story.id } })}
    >
      <Tile motif={story.theme} seed={story.tileSeed} size="100%" rounded={0} />
    </Touchable>
  );
}

/** Carreau encore en terre cuite, pour compléter un pan de mur. */
export const BareTile = ({ seed }: { seed: number }) => (
  <Tile
    motif={(['bhar', 'houma', 'ousoura', 'khrafa', 'koujina'] as const)[seed % 5]!}
    seed={seed}
    size="100%"
    rounded={0}
    progress={0}
  />
);

/** L'histoire mise en avant à l'ouverture de l'application. */
export function Featured({ story, others, label }: { story: Story; others: readonly Story[]; label: string }) {
  const { clock, spoken, region } = useI18n();
  const listen = useListenLabel(story);
  const place = story.region ? region(story.region) : story.place;
  const playing = usePlayer((s) => s.story?.id === story.id && (s.status === 'playing' || s.status === 'loading'));
  return (
    <View style={styles.wrap}>
      <TileBand
        big={<TileLink story={story} />}
        top={others[0] ? <TileLink story={others[0]} /> : <BareTile seed={0} />}
        bottom={others[1] ? <TileLink story={others[1]} /> : <BareTile seed={1} />}
      />
      <View style={styles.words}>
        <Text variant="label" color="accentText">
          {label}
        </Text>
        <Text variant="hero" accessibilityRole="header" content>
          {story.title}
        </Text>
        <View style={styles.meta}>
          <Text color="textSoft" content>
            {story.teller.name}
          </Text>
          {place ? <Plate>{place}</Plate> : null}
        </View>
        <View style={styles.actions}>
          <Button
            title={listen}
            icon={playing ? 'pause' : 'play'}
            onPress={() => playOrToggle(story, { queue: others })}
          />
          <Text color="textSoft" accessibilityLabel={spoken(story.durationMs)}>
            {clock(story.durationMs)}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function FeaturedSkeleton() {
  const { t } = useI18n();
  const third = useThird();
  return (
    <View style={styles.wrap} accessible accessibilityLabel={t.actions.loading} role="progressbar">
      <TileBand
        big={<Skeleton width="100%" height={third * 2 + 3} rounded={0} />}
        top={<Skeleton width="100%" height={third} rounded={0} />}
        bottom={<Skeleton width="100%" height={third} rounded={0} />}
      />
      <View style={styles.words}>
        <Skeleton width="38%" height={18} />
        <Skeleton width="82%" height={36} />
        <Skeleton width="46%" height={20} />
        <Skeleton width={132} height={52} rounded={radius.pill} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xl },
  words: { paddingHorizontal: space.xl, gap: space.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingTop: space.sm },
});
