import { type BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { barBottom, Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import type { IconName } from '@/design-system/icons/paths';
import { makeStyles, useColors } from '@/design-system/theme';
import { MAX_WIDTH, radius, TAB_BAR } from '@/design-system/tokens';
import { usePreferences } from '@/features/preferences/store';
import { useI18n } from '@/i18n';
import { haptics } from '@/lib/haptics';

const TABS = {
  index: { key: 'discover', icon: 'discover' },
  map: { key: 'map', icon: 'map' },
  outings: { key: 'outings', icon: 'outings' },
  notebook: { key: 'notebook', icon: 'notebook' },
} as const satisfies Record<string, { key: string; icon: IconName }>;

/** Barre bleu profond qui flotte au-dessus du contenu. L'onglet ouvert s'éclaire, et son détail prend la terracotta. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const colors = useColors();
  const onboarded = usePreferences((s) => s.onboarded);
  // Première ouverture : l'accueil laisse la place à la présentation. La barre ne doit pas se voir entre les deux.
  if (!onboarded && state.routes[state.index]?.name === 'index') return null;
  return (
    <View pointerEvents="box-none" style={[styles.frame, { paddingBottom: barBottom(insets.bottom) }]}>
      <View role="tablist" style={styles.bar}>
        {state.routes.map((route, index) => {
          const tab = TABS[route.name as keyof typeof TABS];
          if (!tab) return null;
          const focused = state.index === index;
          return (
            <Touchable
              key={route.key}
              accessibilityRole="tab"
              aria-selected={focused}
              label={t.tabs[tab.key]}
              style={styles.tab}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (focused || event.defaultPrevented) return;
                haptics.select();
                navigateToTab(route.key);
              }}
            >
              <Icon
                name={tab.icon}
                color={focused ? colors.onBar : colors.onBarSoft}
                accent={focused ? colors.warm : undefined}
              />
              <Text
                variant="tab"
                color={focused ? 'onBar' : 'onBarSoft'}
                align="center"
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
                maxScale={1.15}
              >
                {t.tabs[tab.key]}
              </Text>
            </Touchable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  frame: { position: 'absolute', bottom: 0, start: 0, end: 0, paddingHorizontal: TAB_BAR.side, alignItems: 'center' },
  bar: {
    height: TAB_BAR.height,
    width: '100%',
    maxWidth: MAX_WIDTH - 2 * TAB_BAR.side,
    borderRadius: radius.pill,
    backgroundColor: c.bar,
    flexDirection: 'row',
    paddingHorizontal: 6,
    boxShadow: `0 8px 22px ${c.shadow}`,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
}));
