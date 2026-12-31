import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PICTURES } from '@/content/pictures';
import {
  Button,
  EmptyState,
  goBack,
  Header,
  IconButton,
  Row,
  Rows,
  Screen,
  Text,
  toast,
} from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import type { IconName } from '@/design-system/icons/paths';
import { makeStyles, useColors } from '@/design-system/theme';
import { MAX_WIDTH, radius, space } from '@/design-system/tokens';
import { paintBrowser } from '@/features/install/install';
import { VisitSheet } from '@/features/notebook/components/VisitSheet';
import { useVisitOf } from '@/features/notebook/queries';
import { placeById } from '@/features/places/catalogue';
import { Shelf } from '@/features/places/components/cards';
import { Facts, Months } from '@/features/places/components/Facts';
import { GoSheet } from '@/features/places/components/GoSheet';
import { Picture } from '@/features/places/components/Picture';
import { SaveButton } from '@/features/places/components/SaveButton';
import { around } from '@/features/places/rank';
import { sun } from '@/features/places/sun';
import { useI18n } from '@/i18n';
import { monthOf, today } from '@/lib/days';
import type { Place } from '@/lib/domain';
import { openLink, photosOf, placeLink } from '@/lib/links';
import { shareText } from '@/lib/share';
import { useClock } from '@/lib/useClock';

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const place = placeById(id);
  if (place) return <Details key={place.id} place={place} />;
  return (
    <Screen header={<Header />}>
      <EmptyState title={t.errors.notFoundTitle} text={t.errors.notFound}>
        <Button title={t.errors.goHome} onPress={() => router.replace('/')} />
      </EmptyState>
    </Screen>
  );
}

function Details({ place }: { place: Place }) {
  const styles = useStyles();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, of, clock, nearDate } = useI18n();
  const now = useClock(today);
  const text = of(place);
  const visit = useVisitOf(place.id);
  const [sheet, setSheet] = useState<'go' | 'visit' | null>(null);
  const sky = PICTURES[place.id]?.sky;

  // Dans un navigateur, la bande derrière l'heure prolonge le ciel de l'image.
  useFocusEffect(
    useCallback(() => {
      if (sky) paintBrowser(sky);
      return () => paintBrowser(colors.background);
    }, [colors.background, sky]),
  );

  const share = async () => {
    const result = await shareText(t.place.shareText(text.name, text.hook), placeLink(place.id));
    if (result === 'copied') toast(t.place.copied, 'check');
    if (result === 'failed') toast(t.errors.unknown, 'alert');
  };

  const dusk = sun(now, place).set;
  const know: [IconName, string][] = [
    ['ticket', place.paid === null ? t.facts.priceUnknown : place.paid ? t.facts.paid : t.facts.free],
    ['family', place.kids ? t.facts.kids : t.facts.noKids],
    ['walk', t.efforts[place.effort]],
  ];

  return (
    <Screen
      bleed
      under
      scroll={false}
      footer={
        <View style={styles.actions}>
          <Button
            title={t.place.plan}
            style={styles.fill}
            onPress={() => router.push({ pathname: '/outing/new', params: { place: place.id } })}
          />
          <Button kind="secondary" title={t.place.go} onPress={() => setSheet('go')} />
        </View>
      }
    >
      <ScrollView style={styles.fill} contentContainerStyle={{ paddingBottom: space.xxl }}>
        <Picture
          place={place}
          corner
          sign={{ size: 82, room: 290, top: insets.top + space.xl, end: 24 }}
          style={[styles.image, { height: 470 + insets.top }]}
        >
          <SaveButton place={place} style={[styles.corner, { end: space.lg }]} />
          <IconButton
            glass
            size={21}
            icon="share"
            label={t.place.share}
            onPress={() => void share()}
            style={[styles.corner, { end: space.lg + 52 }]}
          />
        </Picture>
        <View style={styles.body}>
          <View style={styles.head}>
            <Text variant="title" accessibilityRole="header">
              {text.name}
            </Text>
            <Text color="textSoft">{text.hook}</Text>
          </View>
          <Facts place={place} />
          <Text variant="reading">{text.about}</Text>

          <View style={styles.section}>
            <Text variant="heading" accessibilityRole="header">
              {t.place.todo}
            </Text>
            {text.todo.map((line) => (
              <View key={line} style={styles.todo}>
                <View style={styles.dot} />
                <Text style={styles.fill}>{line}</Text>
              </View>
            ))}
            <View style={styles.tip}>
              <Icon name="signpost" size={24} color={colors.warmText} />
              <Text style={styles.fill}>{text.tip}</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text variant="heading" accessibilityRole="header">
              {t.place.when}
            </Text>
            <Months months={place.months} current={monthOf(now)} />
            <Text variant="small" color="textSoft" style={styles.sunset}>
              {t.place.sunset(clock(dusk.getHours() * 60 + dusk.getMinutes()))}
            </Text>
          </View>

          <View style={styles.section}>
            <Text variant="heading" accessibilityRole="header">
              {t.place.know}
            </Text>
            {know.map(([icon, line]) => (
              <View key={icon} style={styles.known}>
                <Icon name={icon} size={22} color={colors.title} />
                <Text style={styles.fill}>{line}</Text>
              </View>
            ))}
          </View>
        </View>

        <Shelf
          title={t.place.around}
          places={around(place)
            .slice(0, 6)
            .map((near) => near.place)}
        />

        <View style={styles.body}>
          <Rows>
            <Row
              icon="check"
              title={visit ? t.place.visited(nearDate(visit.day, now)) : t.place.visit}
              hint={visit?.note || undefined}
              color={visit ? 'success' : 'title'}
              onPress={() => setSheet('visit')}
            />
            <Row
              icon="camera"
              title={t.place.photos}
              color="title"
              onPress={() =>
                void openLink(photosOf(place)).then((opened) => opened || toast(t.errors.unknown, 'alert'))
              }
            />
          </Rows>
          <Text variant="small" color="textFaint">
            {`${t.place.drawing}. ${t.place.estimate}`}
          </Text>
        </View>
      </ScrollView>

      <IconButton
        glass
        icon="back"
        label={t.actions.back}
        onPress={goBack}
        style={[styles.back, { top: insets.top + space.md }]}
      />
      <GoSheet place={place} visible={sheet === 'go'} onClose={() => setSheet(null)} />
      <VisitSheet
        key={visit?.day ?? 'new'}
        place={place}
        visit={visit}
        visible={sheet === 'visit'}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  image: { borderBottomStartRadius: 30, borderBottomEndRadius: 30, maxWidth: MAX_WIDTH },
  corner: { position: 'absolute', bottom: space.lg },
  back: { position: 'absolute', start: space.lg },
  body: { paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.xxl, gap: space.xxl },
  head: { gap: space.xs },
  section: { gap: space.md },
  todo: { flexDirection: 'row', gap: space.md },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 9, backgroundColor: c.warm },
  tip: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
    marginTop: space.xs,
    borderRadius: radius.card,
    backgroundColor: c.surfaceSoft,
  },
  sunset: { marginTop: space.sm },
  known: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm + 2 },
}));
