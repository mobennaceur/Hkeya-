import { router } from 'expo-router';
import { View } from 'react-native';

import { Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { placeById } from '@/features/places/catalogue';
import { Picture } from '@/features/places/components/Picture';
import { type I18n, useI18n } from '@/i18n';
import { daysBetween, today } from '@/lib/days';
import type { Outing } from '@/lib/domain';
import { capital } from '@/lib/typeset';
import { useClock } from '@/lib/useClock';

import { useOutings } from '../queries';

export const openOuting = (id: string) => router.push({ pathname: '/outing/[id]', params: { id } });

/** Premier lieu d'une sortie : c'est lui qui lui donne son image. */
export const firstPlace = (outing: Pick<Outing, 'stops'>) =>
  outing.stops.map((stop) => placeById(stop.placeId)).find((place) => place !== undefined);
/** Nom donné par la personne, sinon celui du premier lieu, qui suit alors la langue de l'application. */
export function titleOf(outing: Pick<Outing, 'title' | 'stops'>, { of, t }: Pick<I18n, 'of' | 't'>): string {
  const place = firstPlace(outing);
  return outing.title || (place ? of(place).name : t.outing.newTitle);
}
const placesCount = (outing: Outing) => outing.stops.filter((stop) => stop.placeId).length;

/** Une sortie dans la liste : l'image du premier lieu, le jour en toutes lettres, le nombre de lieux et de personnes. */
export function OutingCard({ outing, past }: { outing: Outing; past?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const i18n = useI18n();
  const { t, join, longDate, nearDate, clock } = i18n;
  const now = useClock(today);
  const place = firstPlace(outing);
  const title = titleOf(outing, i18n);
  const when = capital(past ? longDate(outing.day, now) : join(longDate(outing.day, now), clock(outing.startsAt)));
  const counts = join(
    t.outings.stops(placesCount(outing)),
    outing.people.length > 0 && t.outings.people(outing.people.length),
  );
  const soon = !past && daysBetween(now, outing.day) < 7 ? nearDate(outing.day, now) : null;
  return (
    <Touchable
      label={join(title, when, counts)}
      content={title}
      feedback="press"
      onPress={() => openOuting(outing.id)}
      style={styles.card}
    >
      {place ? (
        <Picture band small={past} place={place} style={past ? styles.imagePast : styles.image}>
          {soon ? (
            <View style={styles.soon}>
              <Text variant="smallStrong" color="onWarm">
                {capital(soon)}
              </Text>
            </View>
          ) : null}
        </Picture>
      ) : null}
      <View style={styles.words}>
        <View style={styles.fill}>
          <Text variant="item" content numberOfLines={2}>
            {title}
          </Text>
          <Text variant="small" color="textSoft">
            {when}
          </Text>
          <Text variant="small" color="textFaint">
            {counts}
          </Text>
        </View>
        <Icon name="forward" size={20} color={colors.textFaint} />
      </View>
    </Touchable>
  );
}

/** Sur l'accueil, la prochaine sortie de la semaine passe avant les idées. */
export function NextOuting() {
  const styles = useStyles();
  const colors = useColors();
  const i18n = useI18n();
  const { t, join, nearDate, clock } = i18n;
  const now = useClock(today);
  const { data } = useOutings();
  const next = data?.find((outing) => {
    const days = daysBetween(now, outing.day);
    return days >= 0 && days <= 7;
  });
  if (!next) return null;
  const place = firstPlace(next);
  const title = titleOf(next, i18n);
  const when = capital(join(nearDate(next.day, now), clock(next.startsAt)));
  return (
    <View style={styles.next}>
      <Touchable
        label={join(t.home.next, title, when)}
        content={title}
        feedback="press"
        onPress={() => openOuting(next.id)}
        style={styles.nextRow}
      >
        {place ? <Picture small place={place} style={styles.nextImage} /> : null}
        <View style={styles.fill}>
          <Text variant="small" color="warmText">
            {t.home.next}
          </Text>
          <Text variant="item" content numberOfLines={1}>
            {title}
          </Text>
          <Text variant="small" color="textSoft">
            {when}
          </Text>
        </View>
        <Icon name="forward" size={20} color={colors.textFaint} />
      </Touchable>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  card: { borderRadius: radius.card, backgroundColor: c.surface, overflow: 'hidden' },
  image: { height: 170 },
  imagePast: { height: 96 },
  soon: {
    position: 'absolute',
    top: space.md,
    start: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: c.warmStrong,
  },
  words: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  next: { paddingHorizontal: space.xl, paddingTop: space.lg },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.sm,
    paddingEnd: space.md,
    borderRadius: radius.card,
    backgroundColor: c.surface,
  },
  nextImage: { width: 72, height: 78, borderRadius: radius.field },
}));
