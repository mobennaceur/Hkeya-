import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  EmptyState,
  goBack,
  IconButton,
  Options,
  Scrubber,
  Sheet,
  Spinner,
  SwitchRow,
  Text,
  Touchable,
} from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, PlayerTheme, useColors } from '@/design-system/theme';
import { BareTile } from '@/features/stories/components/Featured';
import { PaintingTile } from '@/design-system/tile/Tile';
import { MAX_WIDTH, radius, space, TOUCH } from '@/design-system/tokens';
import { EndPanel } from '@/features/player/components/EndPanel';
import { SyncedText } from '@/features/player/components/SyncedText';
import { player, type Sleep, usePlayer } from '@/features/player/store';
import { useListenLabel } from '@/features/player/useListenLabel';
import { PLAYBACK_RATES, usePreferences } from '@/features/preferences/store';
import { DemoMark } from '@/features/settings/components/DemoMark';
import { directionProps, useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';
import { SKIP_SECONDS } from '@/services/audio/types';

const SKIP_MS = SKIP_SECONDS * 1000;
const SLEEP_MINUTES = [5, 15, 30, 45] as const;

export default function PlayerRoute() {
  const story = usePlayer((s) => s.story);
  return <PlayerTheme>{story ? <Player story={story} /> : <NothingPlaying />}</PlayerTheme>;
}

function NothingPlaying() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <TopBar />
      <EmptyState
        title={t.wall.emptyTitle}
        text={t.wall.emptyText}
        picture={
          <View style={{ width: 120 }}>
            <BareTile seed={2} />
          </View>
        }
      >
        <Button title={t.wall.emptyAction} onPress={() => router.dismissTo('/explore')} />
      </EmptyState>
    </View>
  );
}

function TopBar({ onSleep, sleep }: { onSleep?: () => void; sleep?: Sleep }) {
  const styles = useStyles();
  const { t } = useI18n();
  const when = sleep && (sleep.kind === 'end' ? t.player.sleepEnd : t.player.sleepMinutes(sleep.minutes));
  return (
    <View style={styles.top}>
      <IconButton icon="down" label={t.actions.close} onPress={goBack} />
      <DemoMark />
      {onSleep ? (
        <IconButton icon="moon" label={when ? t.player.sleepOn(when) : t.player.sleep} dot={!!when} onPress={onSleep} />
      ) : (
        <View style={styles.topEnd} />
      )}
    </View>
  );
}

function Player({ story }: { story: Story }) {
  const styles = useStyles();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const status = usePlayer((s) => s.status);
  const cause = usePlayer((s) => s.cause);
  const positionMs = usePlayer((s) => s.positionMs);
  const sleep = usePlayer((s) => s.sleep);
  const [sleepOpen, setSleepOpen] = useState(false);
  const column = Math.min(width, MAX_WIDTH);
  // Avec du texte, le carreau partage l'écran et cède la place sur un petit téléphone ; sans texte, il l'occupe.
  const tile = Math.round(
    story.segments
      ? Math.min(column * 0.46, height * (height < 640 ? 0.14 : 0.23))
      : Math.min(column * 0.76, height * 0.42),
  );
  const progress = status === 'ended' ? 1 : Math.min(0.999, positionMs / story.durationMs);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + space.sm }]}>
      <TopBar onSleep={() => setSleepOpen(true)} sleep={sleep} />
      <View style={styles.column}>
        <View style={styles.head}>
          <View style={{ width: tile }}>
            <PaintingTile
              motif={story.theme}
              seed={story.tileSeed}
              size={tile}
              progress={progress}
              rounded={radius.tile + 2}
            />
          </View>
          <View style={styles.titles}>
            <Text variant="heading" align="center" accessibilityRole="header" content numberOfLines={2}>
              {story.title}
            </Text>
            <Text color="textSoft" align="center" content>
              {story.teller.name}
            </Text>
          </View>
        </View>

        {status === 'error' ? (
          <View style={styles.center}>
            <Text align="center">{cause === 'network' ? t.errors.network : t.player.failed}</Text>
            <Button
              kind="secondary"
              icon="redo"
              title={t.actions.retry}
              onPress={player.play}
              style={styles.centered}
            />
          </View>
        ) : status === 'ended' ? (
          <EndPanel story={story} />
        ) : story.segments ? (
          <SyncedText
            key={story.id}
            segments={story.segments}
            positionMs={positionMs}
            onSeek={(ms) => void player.seek(ms)}
          />
        ) : (
          <View style={styles.center}>
            <Text variant="reading" color="textSoft" align="center">
              {t.player.noTextTitle}
            </Text>
          </View>
        )}

        <Controls story={story} />
      </View>
      <SleepSheet visible={sleepOpen} sleep={sleep} onClose={() => setSleepOpen(false)} />
    </View>
  );
}

function Controls({ story }: { story: Story }) {
  const styles = useStyles();
  const colors = useColors();
  const { t, clock, spoken, join } = useI18n();
  const status = usePlayer((s) => s.status);
  const positionMs = usePlayer((s) => s.positionMs);
  const next = usePlayer((s) => s.queue[0]);
  const rate = usePreferences((s) => s.playbackRate);
  const [preview, setPreview] = useState<number | null>(null);
  const shown = preview ?? positionMs;
  const playing = status === 'playing';
  const listen = useListenLabel(story);
  const rateText = `×${String(rate).replace('.', ',')}`;
  const nextRate =
    PLAYBACK_RATES[(PLAYBACK_RATES.indexOf(rate as (typeof PLAYBACK_RATES)[number]) + 1) % PLAYBACK_RATES.length]!;

  return (
    <View style={styles.controls}>
      <Scrubber
        value={positionMs}
        max={story.durationMs}
        step={5000}
        label={t.player.position}
        valueText={spoken(shown)}
        onSeek={(ms) => void player.seek(ms)}
        onPreview={setPreview}
      />
      {/* Le temps va de gauche à droite, comme le curseur, dans toutes les langues. */}
      <View {...directionProps('ltr')} style={styles.times}>
        <Text variant="small" color="textSoft">
          {clock(shown)}
        </Text>
        <Text variant="small" color="textSoft">
          {clock(story.durationMs)}
        </Text>
      </View>
      <View {...directionProps('ltr')} style={styles.buttons}>
        <Touchable
          label={t.player.speedValue(rateText)}
          feedback="select"
          onPress={() => player.setRate(nextRate)}
          style={styles.side}
        >
          <Text variant="label">{rateText}</Text>
        </Touchable>
        <IconButton
          icon="rewind"
          size={36}
          caption={String(SKIP_SECONDS)}
          label={t.player.back15}
          feedback="press"
          onPress={() => void player.skip(-SKIP_MS)}
        />
        <Touchable label={listen} feedback="press" onPress={player.toggle} style={styles.play}>
          {status === 'loading' ? (
            <Spinner color={colors.onPrimary} />
          ) : (
            <Icon name={playing ? 'pause' : 'play'} size={34} color={colors.onPrimary} />
          )}
        </Touchable>
        <IconButton
          icon="skip"
          size={36}
          caption={String(SKIP_SECONDS)}
          label={t.player.forward15}
          feedback="press"
          onPress={() => void player.skip(SKIP_MS)}
        />
        <IconButton
          icon="next"
          label={join(t.player.next, next?.title)}
          content={next?.title}
          disabled={!next}
          onPress={() => void player.next()}
        />
      </View>
    </View>
  );
}

const sleepKey = (sleep: Sleep) => (sleep === null ? 'off' : sleep.kind === 'end' ? 'end' : String(sleep.minutes));

function SleepSheet({ visible, sleep, onClose }: { visible: boolean; sleep: Sleep; onClose: () => void }) {
  const { t } = useI18n();
  const autoNext = usePreferences((s) => s.autoNext);
  const set = usePreferences((s) => s.set);
  const choose = (value: string) => {
    if (value === 'off') player.setSleep(null);
    else if (value === 'end') player.setSleep({ kind: 'end' });
    else player.setSleep({ kind: 'at', minutes: Number(value), at: Date.now() + Number(value) * 60_000 });
    onClose();
  };
  return (
    <Sheet visible={visible} title={t.player.sleep} onClose={onClose}>
      <Options
        label={t.player.sleep}
        selected={sleepKey(sleep)}
        onSelect={choose}
        options={[
          { value: 'off', title: t.player.sleepOff },
          { value: 'end', title: t.player.sleepEnd },
          ...SLEEP_MINUTES.map((n) => ({ value: String(n), title: t.player.sleepMinutes(n) })),
        ]}
      />
      <SwitchRow title={t.player.autoNext} value={autoNext} onChange={(on) => set({ autoNext: on })} />
    </Sheet>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xs,
    minHeight: 52,
  },
  topEnd: { width: TOUCH },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  head: { alignItems: 'center', gap: space.lg, paddingHorizontal: space.xxl, paddingBottom: space.md },
  titles: { gap: space.xxs, alignSelf: 'stretch' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingHorizontal: space.xxl },
  centered: { alignSelf: 'center' },
  controls: { paddingHorizontal: space.xl, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: c.line },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    direction: 'ltr',
    paddingHorizontal: space.xs,
    marginTop: -space.sm,
  },
  // L'ordre reculer, lire, avancer suit le temps : il reste le même en arabe.
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    direction: 'ltr',
    paddingTop: space.xs,
  },
  side: { width: 52, height: 48, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
