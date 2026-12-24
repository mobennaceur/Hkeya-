import { View } from 'react-native';

import { Spinner, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius } from '@/design-system/tokens';
import { playOrToggle, usePlayer } from '@/features/player/store';
import { useListenLabel } from '@/features/player/useListenLabel';
import { useI18n } from '@/i18n';
import type { Story } from '@/lib/domain';

interface PlayDiscProps {
  story: Story;
  /** Histoires qui suivront si l'on enchaîne. */
  queue?: readonly Story[];
  size?: number;
}

/** Bouton rond « écouter ». Il reflète l'état réel du lecteur pour cette histoire. */
export function PlayDisc({ story, queue, size = 44 }: PlayDiscProps) {
  const styles = useStyles();
  const colors = useColors();
  const { join } = useI18n();
  const label = useListenLabel(story);
  const status = usePlayer((s) => (s.story?.id === story.id ? s.status : 'idle'));
  return (
    <Touchable
      label={join(label, story.title)}
      content={story.title}
      onPress={() => playOrToggle(story, { queue })}
      hitSlop={6}
    >
      <View style={[styles.disc, { width: size, height: size }]}>
        {status === 'loading' ? (
          <Spinner color={colors.onPrimary} />
        ) : (
          <Icon name={status === 'playing' ? 'pause' : 'play'} size={size * 0.46} color={colors.onPrimary} />
        )}
      </View>
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  disc: { borderRadius: radius.pill, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' },
}));
