import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { useColors } from '@/design-system/theme';
import { Tile } from '@/design-system/tile/Tile';
import { space } from '@/design-system/tokens';
import { useSession } from '@/features/auth/session';
import { StoryActions } from '@/features/stories/components/StoryActions';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

import { player, usePlayer } from '../store';

/** L'histoire est finie : c'est le moment de remercier, de garder, ou d'en écouter une autre. */
export function EndPanel({ story }: { story: Story }) {
  const colors = useColors();
  const { t, join } = useI18n();
  const next = usePlayer((s) => s.queue[0]);
  const mine = useSession((s) => s.session?.userId) === story.teller.id;
  return (
    <ScrollView style={styles.frame} contentContainerStyle={styles.content} alwaysBounceVertical={false}>
      <Text variant="title" align="center" accessibilityRole="header">
        {t.player.ended}
      </Text>
      <StoryActions story={story} mine={mine} />
      {next ? (
        <Touchable
          label={join(t.player.listenNext, next.title, t.story.by(next.teller.name))}
          content={next.title}
          feedback="press"
          onPress={() => void player.next()}
          style={styles.next}
        >
          <Tile motif={next.theme} seed={next.tileSeed} size={56} />
          <View style={styles.words}>
            <Text variant="small" color="textSoft">
              {t.player.listenNext}
            </Text>
            <Text variant="item" content numberOfLines={2}>
              {next.title}
            </Text>
          </View>
          <Icon name="play" size={24} color={colors.text} />
        </Touchable>
      ) : null}
      <Button
        compact
        kind="quiet"
        title={t.player.details}
        onPress={() => router.dismissTo({ pathname: '/story/[id]', params: { id: story.id } })}
        style={styles.centered}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.xxl,
    paddingVertical: space.md,
  },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.lg, alignSelf: 'stretch', minHeight: 64 },
  words: { flex: 1 },
  centered: { alignSelf: 'center' },
});
