import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, EmptyState, ErrorState, ListSkeleton, Screen, Text } from '@/design-system/components';
import { GROUT, space } from '@/design-system/tokens';
import { useIsMember } from '@/features/auth/session';
import { useSavedIds, useWall } from '@/features/library/progress';
import { BareTile, TileLink } from '@/features/stories/components/Featured';
import { StoryRow } from '@/features/stories/components/StoryRow';
import { useThird } from '@/features/stories/components/TileBand';
import { useStoriesByIds } from '@/features/stories/queries';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

/** Trois rangées au moins : le mur donne envie d'être rempli, même avec un seul carreau. */
const MIN_CELLS = 9;

export default function Wall() {
  const { t } = useI18n();
  const wall = useWall();
  const member = useIsMember();
  const savedIds = useSavedIds();
  const saved = useStoriesByIds(savedIds);
  const savedStories = savedIds.flatMap((id) => saved.data?.find((s) => s.id === id) ?? []);

  return (
    <Screen bleed>
      <View style={styles.head}>
        <Text variant="title" accessibilityRole="header">
          {t.wall.title}
        </Text>
        {wall.count > 0 ? <Text color="textSoft">{t.wall.count(wall.count)}</Text> : null}
        {wall.isError && wall.data ? <Banner icon="offline">{t.errors.offlineBanner}</Banner> : null}
      </View>

      {wall.isError && !wall.data ? (
        <ErrorState error={wall.error} onRetry={() => void wall.refetch()} />
      ) : wall.count > 0 ? (
        <Grid stories={wall.tiles} />
      ) : (
        <View>
          <Grid stories={[]} />
          <EmptyState title={t.wall.emptyTitle} text={t.wall.emptyText}>
            <Button title={t.wall.emptyAction} onPress={() => router.navigate('/explore')} />
          </EmptyState>
        </View>
      )}

      {wall.inProgress.length ? (
        <View style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            {t.wall.inProgress}
          </Text>
          {wall.inProgress.map((started) => (
            <StoryRow key={started.story.id} story={started.story} started={started} />
          ))}
        </View>
      ) : null}

      {member ? (
        <View style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            {t.wall.saved}
          </Text>
          {savedIds.length === 0 ? (
            <Text color="textSoft">{t.wall.savedEmpty}</Text>
          ) : saved.isPending ? (
            <ListSkeleton rows={2} />
          ) : (
            savedStories.map((s, i) => <StoryRow key={s.id} story={s} queue={savedStories.slice(i + 1)} />)
          )}
        </View>
      ) : null}
    </Screen>
  );
}

function Grid({ stories }: { stories: readonly Story[] }) {
  const third = useThird();
  const cells = Math.max(stories.length ? MIN_CELLS : 3, Math.ceil(stories.length / 3) * 3);
  return (
    <View style={styles.grid}>
      {Array.from({ length: cells }, (_, i) => {
        const story = stories[i];
        return (
          <View key={story?.id ?? `nu-${i}`} style={{ width: third }}>
            {story ? <TileLink story={story} /> : <BareTile seed={i} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.lg, gap: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GROUT },
  section: { paddingHorizontal: space.xl, paddingTop: space.xxxl, gap: space.xs },
});
