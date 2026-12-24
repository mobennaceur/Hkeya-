import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { IconButton, Scrubber, Text } from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { player } from '@/features/player/store';
import { useI18n } from '@/i18n';
import { setPlaybackMode } from '@/services/audio/engine';
import { recordings } from '@/services/recordings';

/** Réécoute d'une prise pas encore publiée. Elle ne compte ni dans l'avancement, ni sur le mur. */
export function TakePreview({ recording, durationMs }: { recording: string; durationMs: number }) {
  const styles = useStyles();
  const { t, clock, spoken } = useI18n();
  const [uri, setUri] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const audio = useAudioPlayer(uri, { updateInterval: 200 });
  const status = useAudioPlayerStatus(audio);

  useEffect(() => {
    let alive = true;
    recordings.uri(recording).then(
      (found) => alive && setUri(found),
      () => alive && setMissing(true),
    );
    return () => {
      alive = false;
    };
  }, [recording]);

  const toggle = async () => {
    if (status.playing) return audio.pause();
    player.pause();
    // Le micro vient de servir : sans ce réglage, la voix sortirait par l'écouteur, ou pas du tout en mode silencieux.
    await setPlaybackMode().catch(() => undefined);
    if (status.didJustFinish || status.currentTime * 1000 >= durationMs - 200) await audio.seekTo(0);
    audio.play();
  };
  const positionMs = Math.min(status.currentTime * 1000, durationMs);

  if (missing) return <Text color="danger">{t.errors.audio}</Text>;
  return (
    <View style={styles.box}>
      <IconButton
        filled
        icon={status.playing ? 'pause' : 'play'}
        label={status.playing ? t.story.pause : t.publish.listen}
        disabled={!uri}
        onPress={() => void toggle()}
      />
      <View style={styles.track}>
        <Scrubber
          value={positionMs}
          max={durationMs}
          step={5000}
          label={t.player.position}
          valueText={spoken(positionMs)}
          onSeek={(ms) => void audio.seekTo(ms / 1000)}
        />
      </View>
      <Text variant="small" color="textSoft">
        {clock(status.playing || positionMs > 0 ? positionMs : durationMs)}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingStart: space.sm,
    paddingEnd: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.card,
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.line,
  },
  track: { flex: 1 },
}));
