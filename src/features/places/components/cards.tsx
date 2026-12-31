import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Button, Text, Touchable } from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import type { Place } from '@/lib/domain';

import { useOrigin } from '../origin';
import { road } from '../travel';

import { Picture } from './Picture';
import { SaveButton } from './SaveButton';

export const openPlace = (place: Place) => router.push({ pathname: '/place/[id]', params: { id: place.id } });

/** « 1 h 05 de route », ou rien quand on y est déjà. */
export function useRoad(place: Place): { minutes: number; text: string | null } {
  const { t, duration } = useI18n();
  const { point } = useOrigin();
  const { minutes } = road(point, place);
  return { minutes, text: minutes ? t.facts.road(duration(minutes)) : null };
}

/** Grande carte : l'image parle d'abord, les trois repères tiennent sur une ligne. */
export function PlaceCard({ place, onPress = () => openPlace(place) }: { place: Place; onPress?: () => void }) {
  const styles = useStyles();
  const { t, of, join, duration } = useI18n();
  const { text: roadText } = useRoad(place);
  const { name } = of(place);
  const facts = [roadText, t.facts.stay(duration(place.hours * 60)), place.paid === false && t.facts.free];
  return (
    <View>
      <Touchable label={join(name, of(place).hook, ...facts)} feedback="press" onPress={onPress}>
        <Picture place={place} corner sign={{ size: 64, room: 230 }} style={styles.cardImage} />
        <Text variant="heading" style={styles.cardName}>
          {name}
        </Text>
        <View style={styles.facts}>
          {facts.map((fact) =>
            fact ? (
              <Text key={fact} variant="small" color="textSoft">
                {fact}
              </Text>
            ) : null,
          )}
        </View>
      </Touchable>
      <SaveButton place={place} style={styles.cardSave} />
    </View>
  );
}

/** Vignette d'une rangée qui défile. */
export function PlaceTile({ place, meta }: { place: Place; meta?: string }) {
  const styles = useStyles();
  const { of, join } = useI18n();
  const { text } = useRoad(place);
  const line = meta ?? text;
  return (
    <Touchable label={join(of(place).name, line)} feedback="press" onPress={() => openPlace(place)} style={styles.tile}>
      <Picture small place={place} style={styles.tileImage} />
      <View style={styles.tileWords}>
        <Text variant="label" color="title" numberOfLines={2}>
          {of(place).name}
        </Text>
        {line ? (
          <Text variant="small" color="textSoft" numberOfLines={1}>
            {line}
          </Text>
        ) : null}
      </View>
    </Touchable>
  );
}

interface PlaceRowProps {
  place: Place;
  /** Remplace l'accroche : une date de visite, une note. */
  line?: string;
  meta?: string | null;
  /** La ligne sert à choisir, pas à ouvrir. */
  onPress?: () => void;
  trailing?: ReactNode;
}

/** Ligne d'une liste de lieux. */
export function PlaceRow({ place, line, meta, onPress = () => openPlace(place), trailing }: PlaceRowProps) {
  const styles = useStyles();
  const { t, of, join } = useI18n();
  const { text } = useRoad(place);
  const { name, hook } = of(place);
  const detail = meta === undefined ? join(text, place.paid === false && t.facts.free) : meta;
  return (
    <View style={styles.row}>
      <Touchable label={join(name, line ?? hook, detail)} onPress={onPress} style={styles.rowMain}>
        <Picture small place={place} style={styles.rowImage} />
        <View style={styles.rowWords}>
          <Text variant="item" numberOfLines={2}>
            {name}
          </Text>
          <Text variant="small" color="textSoft" numberOfLines={3}>
            {line ?? hook}
          </Text>
          {detail ? (
            <Text variant="smallStrong" color="accentText" numberOfLines={1}>
              {detail}
            </Text>
          ) : null}
        </View>
      </Touchable>
      {trailing}
    </View>
  );
}

/** Rangée de vignettes qui sort du cadre : on voit qu'il y en a d'autres. */
export function Shelf({ title, places, onAll }: { title: string; places: readonly Place[]; onAll?: () => void }) {
  const styles = useStyles();
  const { t } = useI18n();
  if (!places.length) return null;
  return (
    <View style={styles.shelf}>
      <View style={styles.shelfHead}>
        <Text variant="heading" accessibilityRole="header" style={styles.fill}>
          {title}
        </Text>
        {onAll ? (
          <Button
            compact
            kind="quiet"
            flush="end"
            title={t.actions.seeAll}
            accessibilityLabel={`${t.actions.seeAll} : ${title}`}
            onPress={onAll}
          />
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelfRow}>
        {places.map((place) => (
          <PlaceTile key={place.id} place={place} />
        ))}
      </ScrollView>
    </View>
  );
}

const TILE = 156;

const useStyles = makeStyles(() => ({
  fill: { flex: 1 },
  cardImage: { height: 392, borderRadius: radius.card },
  cardName: { marginTop: space.md },
  cardSave: { position: 'absolute', top: space.md, start: space.md },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md + 2, marginTop: space.xxs },
  tile: { width: TILE },
  tileImage: { width: TILE, height: 192, borderRadius: 18 },
  tileWords: { paddingTop: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  rowImage: { width: 84, height: 100, borderRadius: radius.field },
  rowWords: { flex: 1, gap: 3 },
  shelf: { gap: space.md },
  shelfHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    minHeight: 40,
  },
  shelfRow: { gap: space.md, paddingHorizontal: space.xl },
}));
