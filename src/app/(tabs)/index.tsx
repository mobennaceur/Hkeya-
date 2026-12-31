import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Chip, IconButton, Screen, Text, Touchable } from '@/design-system/components';
import { Motif } from '@/design-system/brand/Motif';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { useNotices } from '@/features/inbox/notices';
import { InstallCard } from '@/features/install/components/InstallCard';
import { browse } from '@/features/map/store';
import { useVisitedIds } from '@/features/notebook/queries';
import { NextOuting } from '@/features/outings/components/OutingCard';
import { PLACES, placesFor } from '@/features/places/catalogue';
import { PlaceCard, Shelf } from '@/features/places/components/cards';
import { StartSheet } from '@/features/places/components/StartPicker';
import { useOrigin, useTaste } from '@/features/places/origin';
import { ideaOf, ranked } from '@/features/places/rank';
import { road } from '@/features/places/travel';
import { usePreferences } from '@/features/preferences/store';
import { useI18n } from '@/i18n';
import { KINDS } from '@/lib/domain';
import { capital } from '@/lib/typeset';

const NEAR = 90;

export default function DiscoverScreen() {
  const onboarded = usePreferences((s) => s.onboarded);
  return onboarded ? <Discover /> : <Redirect href="/onboarding" />;
}

function Discover() {
  const styles = useStyles();
  const colors = useColors();
  const { t, longDate, region, kind } = useI18n();
  const origin = useOrigin();
  const visited = useVisitedIds();
  const taste = useTaste(visited);
  const { unread } = useNotices();
  const [choosing, setChoosing] = useState(false);
  const { day, month, tastes } = taste;

  const { idea, near, season, liked } = useMemo(() => {
    const today = ideaOf(day, taste);
    const others = ranked(taste).filter((place) => place.id !== today.id);
    return {
      idea: today,
      near: PLACES.filter((place) => place.id !== today.id)
        .map((place) => ({ place, minutes: road(taste.from, place).minutes }))
        .filter(({ minutes }) => minutes <= NEAR)
        .sort((a, b) => a.minutes - b.minutes)
        .slice(0, 10)
        .map(({ place }) => place),
      season: others.filter((place) => place.months.includes(month)).slice(0, 10),
      liked: tastes.length ? others.filter((place) => place.kinds.some((k) => tastes.includes(k))).slice(0, 10) : [],
    };
  }, [day, month, taste, tastes]);

  return (
    <Screen bleed>
      <View style={styles.head}>
        <View style={styles.fill}>
          <Touchable
            onPress={() => setChoosing(true)}
            label={t.home.from(longDate(day, day), origin.here ? t.start.here : region(origin.region))}
            aria-haspopup="dialog"
            style={styles.start}
          >
            <Text color="textSoft" numberOfLines={1} style={styles.shrink}>
              {capital(t.home.from(longDate(day, day), origin.here ? t.start.here : region(origin.region)))}
            </Text>
            <Icon name="down" size={16} color={colors.textSoft} />
          </Touchable>
          <Text variant="display" accessibilityRole="header">
            {t.home.title}
          </Text>
        </View>
        <IconButton
          icon="bell"
          size={26}
          label={t.home.notices(unread)}
          dot={unread > 0}
          onPress={() => router.push('/notifications')}
          style={styles.bell}
        />
      </View>

      <View style={styles.gutter}>
        <Touchable
          label={t.home.search}
          accessibilityRole="search"
          onPress={() => browse({}, 'list', true)}
          style={styles.search}
        >
          <Icon name="search" size={21} color={colors.title} />
          <Text color="textFaint" numberOfLines={1} style={styles.shrink}>
            {t.home.search}
          </Text>
        </Touchable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip icon="car" title={t.home.quickHour} onPress={() => browse({ within: 60 })} />
        <Chip icon="family" title={t.home.quickKids} onPress={() => browse({ kids: true })} />
        <Chip icon="ticket" title={t.home.quickFree} onPress={() => browse({ free: true })} />
        <Chip icon="sun" title={t.home.quickSeason} onPress={() => browse({ season: true })} />
      </ScrollView>

      <NextOuting />
      <InstallCard style={[styles.gutter, styles.block]} />

      <View style={[styles.gutter, styles.block]}>
        <Text variant="heading" accessibilityRole="header">
          {t.home.idea}
        </Text>
        <PlaceCard place={idea} />
      </View>

      <View style={[styles.gutter, styles.block]}>
        <Touchable
          label={t.home.surprise}
          feedback="press"
          onPress={() => router.push({ pathname: '/outing/new', params: { idea: '1' } })}
          style={styles.surprise}
        >
          <Motif color={colors.onBar} side={84} fade={colors.accentStrong} />
          <View style={styles.fill}>
            <Text variant="item" color="onBar">
              {t.home.surprise}
            </Text>
            <Text variant="small" color="onBar">
              {t.home.surpriseText}
            </Text>
          </View>
          <View style={styles.sun}>
            <Icon name="signpost" size={26} color={colors.onWarm} />
          </View>
        </Touchable>
      </View>

      <View style={styles.shelves}>
        <Shelf title={t.home.near} places={near} onAll={() => browse({ within: NEAR })} />
        <Shelf title={t.home.liked} places={liked} onAll={() => browse({ kinds: tastes })} />
        <Shelf
          title={t.home.season(t.time.months[month - 1]!)}
          places={season}
          onAll={() => browse({ season: true })}
        />
      </View>

      <View style={[styles.gutter, styles.block]}>
        <Text variant="heading" accessibilityRole="header">
          {t.home.kinds}
        </Text>
        <View style={styles.kinds}>
          {KINDS.map((code) => (
            <Touchable
              key={code}
              label={`${kind(code)}, ${t.facts.places(placesFor(code).length)}`}
              onPress={() => browse({ kinds: [code] })}
              style={styles.kind}
            >
              <Icon name={code} size={26} color={colors.title} />
              <View style={styles.shrink}>
                <Text variant="label" color="title" numberOfLines={1}>
                  {kind(code)}
                </Text>
                <Text variant="small" color="textFaint">
                  {t.facts.places(placesFor(code).length)}
                </Text>
              </View>
            </Touchable>
          ))}
        </View>
      </View>
      <StartSheet visible={choosing} onClose={() => setChoosing(false)} />
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  gutter: { paddingHorizontal: space.xl },
  block: { paddingTop: space.xxl, gap: space.md },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingStart: space.xl,
    paddingEnd: space.sm,
    paddingTop: space.sm,
  },
  start: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 32, alignSelf: 'flex-start' },
  bell: { marginTop: space.xs },
  search: {
    height: 52,
    marginTop: space.md,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    paddingHorizontal: space.lg,
  },
  chips: { gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.md },
  surprise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    paddingStart: space.xl,
    borderRadius: radius.card,
    backgroundColor: c.accentStrong,
    overflow: 'hidden',
  },
  sun: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.warm,
  },
  shelves: { paddingTop: space.xxl, gap: space.xxl },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm + 2 },
  kind: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    paddingHorizontal: space.md,
    borderRadius: 18,
    backgroundColor: c.surface,
  },
}));
