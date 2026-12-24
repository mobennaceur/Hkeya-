import { useEffect, useId } from 'react';
import { Platform, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { Icon } from '../icons/Icon';
import { fadeIn, fadeOut } from '../motion';
import { makeStyles, useColors } from '../theme';
import { MAX_WIDTH, radius, space } from '../tokens';

import { Text } from './Text';
import { dismissToast, useToast } from './toast';

/** Quatre secondes, plus deux par tranche de trente caractères : le temps de lire. */
const durationOf = (text: string) => 4000 + Math.floor(text.length / 30) * 2000;

export function ToastHost() {
  const styles = useStyles();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const id = useId();
  const front = useToast((s) => s.hosts.at(-1) === id);
  const latest = useToast((s) => s.current);
  const current = front ? latest : null;

  useEffect(() => {
    useToast.setState((s) => ({ hosts: [...s.hosts, id] }));
    return () => useToast.setState((s) => ({ hosts: s.hosts.filter((host) => host !== id) }));
  }, [id]);

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => dismissToast(current.id), durationOf(current.text));
    return () => clearTimeout(timer);
  }, [current]);

  const host = (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + space.sm }]}>
      {current ? (
        <Animated.View
          key={current.id}
          entering={fadeIn}
          exiting={fadeOut}
          style={styles.toast}
          role="status"
          accessibilityLiveRegion="polite"
        >
          {current.icon ? <Icon name={current.icon} size={20} color={colors.onToast} /> : null}
          <Text variant="smallStrong" color="onToast" style={styles.text}>
            {current.text}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
  if (Platform.OS !== 'ios') return host;
  // Sur iOS, un écran présenté par-dessus cacherait le message : il s'affiche dans une couche posée au dernier moment.
  return current ? (
    <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>{host}</FullWindowOverlay>
  ) : null;
}

const useStyles = makeStyles((c) => ({
  host: { position: 'absolute', start: space.lg, end: space.lg, alignItems: 'center', zIndex: 10 },
  toast: {
    maxWidth: MAX_WIDTH - space.xxxl,
    minHeight: 48,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: c.toastLine,
    backgroundColor: c.toast,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    boxShadow: `0 6px 20px ${c.shadow}`,
  },
  text: { flexShrink: 1 },
}));
