import { Tabs } from 'expo-router/js-tabs';

import { useColors } from '@/design-system/theme';
import { TabBar } from '@/navigation/TabBar';

export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="outings" />
      <Tabs.Screen name="notebook" />
    </Tabs>
  );
}
