import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { View } from 'react-native';

import { Plate, Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { Tile } from '@/design-system/tile/Tile';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

import { PlayDisc } from './PlayDisc';

interface StoryRowProps {
  story: Story;
  /** Histoires qui suivront si l'on enchaîne. */
  queue?: readonly Story[];
  /** Histoire commencée : part déjà écoutée et temps restant. */
  started?: { readonly share: number; readonly leftMs: number };
  trailing?: ReactNode;
}

/** Une histoire dans une liste : son carreau, son titre, qui la dit, d'où elle vient, et de quoi l'écouter tout de suite. */
export function StoryRow({ story, queue, started, trailing }: StoryRowProps) {
  const styles = useStyles();
  const colors = useColors();
  const { t, clock, spoken, region, join } = useI18n();
  const place = story.region ? region(story.region) : story.place;
  const locked = story.visibility === 'private';
  return (
    <View style={styles.row}>
      <Touchable
        accessibilityRole="link"
        label={join(
          story.title,
          t.story.by(story.teller.name),
          place,
          started ? t.record.remaining(spoken(started.leftMs)) : spoken(story.durationMs),
          locked && t.story.onlyYou,
          story.status === 'review' && t.story.reviewing,
        )}
        content={story.title}
        onPress={() => router.navigate({ pathname: '/story/[id]', params: { id: story.id } })}
        style={styles.main}
      >
        <Tile motif={story.theme} seed={story.tileSeed} size={76} progress={started?.share} />
        <View style={styles.words}>
          <Text variant="item" content numberOfLines={2}>
            {story.title}
          </Text>
          <Text variant="small" color="textSoft" content numberOfLines={1}>
            {story.teller.name}
          </Text>
          <View style={styles.meta}>
            {place ? <Plate>{place}</Plate> : null}
            <Text variant="small" color="textFaint">
              {started ? t.record.remaining(clock(started.leftMs)) : clock(story.durationMs)}
            </Text>
            {locked ? <Icon name="lock" size={15} color={colors.textFaint} /> : null}
            {story.status === 'review' ? (
              <Text variant="small" color="warmText">
                {t.story.reviewing}
              </Text>
            ) : null}
          </View>
        </View>
      </Touchable>
      {trailing ?? <PlayDisc story={story} queue={queue} />}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  words: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: 2, flexWrap: 'wrap' },
}));
