import { router } from 'expo-router';
import { type BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import type { IconName } from '@/design-system/icons/paths';
import { makeStyles, useColors } from '@/design-system/theme';
import { MAX_WIDTH, space } from '@/design-system/tokens';
import { MiniPlayer } from '@/features/player/components/MiniPlayer';
import { useI18n } from '@/i18n';
import { haptics } from '@/lib/haptics';

const TABS = {
  index: { key: 'home', icon: 'home', active: 'homeActive' },
  explore: { key: 'explore', icon: 'explore', active: 'exploreActive' },
  wall: { key: 'wall', icon: 'wall', active: 'wallActive' },
  profile: { key: 'profile', icon: 'profile', active: 'profileActive' },
} as const satisfies Record<string, { key: string; icon: IconName; active: IconName }>;

type TabName = keyof typeof TABS;

/** Arc outrepassé, 52 sur 56 : la porte de la marque, posée sur la barre comme sur un seuil. */
const DOOR = 'M2 56V32A25 25 0 1 1 50 32V56Z';

/** Barre bleu profond. Au centre, une porte terracotta : le seul geste mis en avant est celui de raconter. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const colors = useColors();

  const tab = (name: TabName) => {
    const index = state.routes.findIndex((r) => r.name === name);
    const route = state.routes[index];
    if (!route) return null;
    const focused = state.index === index;
    const { key, icon, active } = TABS[name];
    return (
      <Touchable
        key={name}
        accessibilityRole="tab"
        aria-selected={focused}
        label={t.tabs[key]}
        style={styles.tab}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (focused || event.defaultPrevented) return;
          haptics.select();
          navigateToTab(route.key);
        }}
      >
        <Icon name={focused ? active : icon} color={focused ? colors.onBar : colors.onBarSoft} />
        <Text
          variant="tab"
          color={focused ? 'onBar' : 'onBarSoft'}
          align="center"
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
          maxScale={1}
        >
          {t.tabs[key]}
        </Text>
      </Touchable>
    );
  };

  return (
    <View style={styles.frame}>
      <MiniPlayer underDoor />
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.xs) }]}>
        <View style={styles.row}>
          {/* « Raconter » est un bouton, pas un onglet : il sépare deux groupes, sinon un lecteur d'écran le compterait parmi eux. */}
          <View role="tablist" style={styles.group}>
            {tab('index')}
            {tab('explore')}
          </View>
          <Touchable
            label={t.tabs.record}
            feedback="door"
            onPress={() => router.navigate('/record')}
            style={styles.tab}
          >
            <View style={styles.door}>
              <Svg width={52} height={56} viewBox="0 0 52 56" style={StyleSheet.absoluteFill} aria-hidden>
                <Path d={DOOR} fill={colors.warm} />
              </Svg>
              <View>
                <Icon name="mic" size={26} color={colors.onWarm} />
              </View>
            </View>
            <Text
              variant="tab"
              color="onBar"
              align="center"
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
              maxScale={1}
            >
              {t.tabs.record}
            </Text>
          </Touchable>
          <View role="tablist" style={styles.group}>
            {tab('wall')}
            {tab('profile')}
          </View>
        </View>
      </View>
    </View>
  );
}

const RISE = 14;

const useStyles = makeStyles((c) => ({
  frame: { backgroundColor: c.background },
  bar: { backgroundColor: c.bar },
  row: { flexDirection: 'row', width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.xs },
  group: { flex: 2, flexDirection: 'row' },
  tab: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    paddingBottom: space.xs + 2,
  },
  door: {
    width: 52,
    height: 56,
    marginTop: -RISE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: space.xs,
  },
}));
