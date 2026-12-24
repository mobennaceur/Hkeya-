import { router } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, Text, Touchable } from '@/design-system/components';
import { fadeIn, fadeOut } from '@/design-system/motion';
import { makeStyles, PlayerTheme, ThemeProvider } from '@/design-system/theme';
import { Tile } from '@/design-system/tile/Tile';
import { light, MAX_WIDTH, radius, space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

import { player, usePlayer } from '../store';
import { useListenLabel } from '../useListenLabel';

/**
 * Le lecteur replié. Sur la barre d'onglets, `underDoor` laisse la place à la porte « Raconter » qui dépasse.
 * Ailleurs, il est posé au bord de l'écran et respecte la zone sûre.
 */
export function MiniPlayer({ underDoor }: { underDoor?: boolean }) {
  const story = usePlayer((s) => s.story);
  if (!story) return null;
  return (
    <Animated.View entering={fadeIn} exiting={fadeOut}>
      <PlayerTheme>
        <Bar story={story} underDoor={underDoor} />
      </PlayerTheme>
    </Animated.View>
  );
}

function Bar({ story, underDoor }: { story: Story; underDoor?: boolean }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t, join } = useI18n();
  const listen = useListenLabel(story);
  const status = usePlayer((s) => s.status);
  const cause = usePlayer((s) => s.cause);
  // Un pas par pour cent : inutile de redessiner quatre fois par seconde.
  const percent = usePlayer((s) => Math.floor((s.positionMs / story.durationMs) * 100));
  const playing = status === 'playing' || status === 'loading';
  const failure = status === 'error' && (cause === 'network' ? t.errors.networkShort : t.player.failed);
  return (
    <View style={[styles.slab, { paddingBottom: underDoor ? 0 : insets.bottom }]}>
      <View style={[styles.row, underDoor && styles.underDoor]}>
        <Touchable
          label={join(t.player.open, story.title, failure)}
          content={story.title}
          onPress={() => router.navigate('/player')}
          style={styles.main}
        >
          {/* Terre cuite claire : sur le bleu, un carreau pas encore peint se confondrait avec la barre. */}
          <ThemeProvider colors={light}>
            <Tile
              motif={story.theme}
              seed={story.tileSeed}
              size={44}
              progress={status === 'ended' ? 1 : percent / 100}
            />
          </ThemeProvider>
          <View style={styles.words}>
            <Text variant="smallStrong" content numberOfLines={1}>
              {story.title}
            </Text>
            <Text variant="tab" color={failure ? 'danger' : 'textSoft'} content={!failure} numberOfLines={1}>
              {failure || story.teller.name}
            </Text>
          </View>
        </Touchable>
        <IconButton icon={playing ? 'pause' : 'play'} label={listen} feedback="press" onPress={player.toggle} />
        <IconButton icon="close" size={20} color="textSoft" label={t.actions.close} onPress={player.close} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  slab: { backgroundColor: c.surface, borderTopStartRadius: radius.card, borderTopEndRadius: radius.card },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: space.md,
    paddingEnd: space.xs,
    paddingVertical: space.sm,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  underDoor: { paddingBottom: space.lg },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  words: { flex: 1 },
}));
