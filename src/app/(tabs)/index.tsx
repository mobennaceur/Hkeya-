import { Redirect, router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { Banner, Button, ErrorState, IconButton, Screen, Text } from '@/design-system/components';
import { Mark } from '@/design-system/brand/Logo';
import { useColors } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { useUnreadCount } from '@/features/inbox/queries';
import { InstallCard } from '@/features/install/components/InstallCard';
import { useWall } from '@/features/library/progress';
import { useMe } from '@/features/people/queries';
import { usePreferences } from '@/features/preferences/store';
import { Featured, FeaturedSkeleton } from '@/features/stories/components/Featured';
import { StoryRow } from '@/features/stories/components/StoryRow';
import { WeeklyQuestion } from '@/features/stories/components/WeeklyQuestion';
import { useStories, useStoryOfTheDay } from '@/features/stories/queries';
import { DemoMark } from '@/features/settings/components/DemoMark';
import { useI18n } from '@/i18n';
import { hourNow, useClock } from '@/lib/useClock';

const LATEST = 4;

export default function HomeRoute() {
  const onboarded = usePreferences((s) => s.onboarded);
  return onboarded ? <Home /> : <Redirect href="/onboarding" />;
}

function Home() {
  const { t } = useI18n();
  const colors = useColors();
  const listenLangs = usePreferences((s) => s.listenLangs);
  const today = useStoryOfTheDay();
  const latest = useStories({ langs: listenLangs, sort: 'recent' });
  const { inProgress } = useWall();
  const hour = useClock(hourNow);
  const evening = hour >= 18 || hour < 4;

  const story = today.data;
  const others = latest.stories.filter((s) => s.id !== story?.id);
  const refresh = () => void Promise.all([today.refetch(), latest.refetch()]);

  return (
    <Screen
      bleed
      header={<HomeHeader />}
      refreshControl={
        <RefreshControl
          refreshing={today.isRefetching && latest.isRefetching}
          onRefresh={refresh}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
    >
      {story && today.isError ? (
        <View style={styles.notice}>
          <Banner icon="offline">{t.errors.offlineBanner}</Banner>
        </View>
      ) : null}
      <InstallCard style={styles.notice} />

      {story ? (
        <Featured story={story} others={others.slice(0, 2)} label={evening ? t.home.tonight : t.home.today} />
      ) : today.isError ? (
        <ErrorState error={today.error} onRetry={refresh} />
      ) : (
        <FeaturedSkeleton />
      )}

      {inProgress[0] ? (
        <View style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            {t.home.resume}
          </Text>
          <StoryRow story={inProgress[0].story} started={inProgress[0]} />
        </View>
      ) : null}

      {others.length ? (
        <View style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            {t.home.latest}
          </Text>
          <View>
            {others.slice(0, LATEST).map((s, i) => (
              <StoryRow key={s.id} story={s} queue={others.slice(i + 1)} />
            ))}
          </View>
          <Button
            kind="quiet"
            title={t.actions.seeMore}
            onPress={() => router.navigate('/explore')}
            style={styles.more}
          />
        </View>
      ) : null}

      <View style={styles.question}>
        <WeeklyQuestion />
      </View>
    </Screen>
  );
}

function HomeHeader() {
  const { t, greeting, join } = useI18n();
  const me = useMe();
  const unread = useUnreadCount();
  const hour = useClock(hourNow);
  return (
    <View style={styles.header}>
      <Mark size={34} />
      <View style={styles.greeting}>
        <Text variant="item" numberOfLines={1}>
          {t.home.hello(greeting(hour), me.data?.name ?? null)}
        </Text>
        <DemoMark />
      </View>
      <IconButton
        icon="bell"
        dot={unread > 0}
        label={join(t.inbox.open, unread > 0 && t.inbox.unread(unread))}
        onPress={() => router.navigate('/notifications')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingStart: space.xl,
    paddingEnd: space.sm,
    minHeight: 60,
  },
  greeting: { flex: 1 },
  notice: { paddingHorizontal: space.xl, paddingBottom: space.md },
  section: { paddingHorizontal: space.xl, paddingTop: space.xxxl, gap: space.xs },
  // Le texte s'aligne sur la liste, pas sur la zone d'appui.
  more: { marginStart: -space.sm },
  question: { paddingTop: space.xxxl, marginBottom: -space.xxl },
});
