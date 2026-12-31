import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button, Header, Screen, Text, toast } from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { useVisitedIds } from '@/features/notebook/queries';
import { firstPlace } from '@/features/outings/components/OutingCard';
import { PlaceSheet } from '@/features/outings/components/sheets';
import { Timeline } from '@/features/outings/components/Timeline';
import { WhenFields } from '@/features/outings/components/WhenFields';
import { dayFor, goodStart, planOf, stopAt } from '@/features/outings/plan';
import { useSaveOuting } from '@/features/outings/queries';
import { placeById } from '@/features/places/catalogue';
import { Picture } from '@/features/places/components/Picture';
import { useOrigin, useTaste } from '@/features/places/origin';
import { ranked } from '@/features/places/rank';
import { road } from '@/features/places/travel';
import { useI18n } from '@/i18n';
import { addDays, nextSaturday, today } from '@/lib/days';
import type { Outing, Place } from '@/lib/domain';
import { haptics } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { hourNow, useClock } from '@/lib/useClock';

type Draft = Pick<Outing, 'day' | 'startsAt' | 'from' | 'stops'>;

/** Prochain samedi. Un samedi après midi, il est trop tard : dimanche. */
const proposedDay = () => {
  const now = today();
  const saturday = nextSaturday(now);
  return saturday === now && hourNow() >= 12 ? addDays(now, 1) : saturday;
};

export default function NewOutingScreen() {
  const styles = useStyles();
  const params = useLocalSearchParams<{ place?: string; idea?: string }>();
  const wantsIdea = params.idea === '1';
  const { t, of } = useI18n();
  const origin = useOrigin();
  const taste = useTaste(useVisitedIds());
  const save = useSaveOuting();
  const now = useClock(today);
  const [picking, setPicking] = useState(false);

  /** Meilleures idées à moins de deux heures et demie, dans l'ordre. */
  const ideas = useMemo(() => ranked(taste).filter((place) => road(taste.from, place).minutes <= 150), [taste]);
  const [turn, setTurn] = useState(0);
  const proposal = (place: Place | undefined, day: string): Draft =>
    dayFor(taste, origin.region, day, t.outing.breaks[0]!, place);
  const single = (place: Place, day: string): Draft => ({
    day,
    from: origin.region,
    startsAt: goodStart(place, origin.point, day),
    stops: [stopAt(place)],
  });
  const [draft, setDraft] = useState<Draft>(() => {
    const day = proposedDay();
    const place = placeById(params.place);
    if (wantsIdea) return proposal(ideas[0], day);
    return place ? single(place, day) : { day, from: origin.region, startsAt: '09:00', stops: [] };
  });
  const place = firstPlace(draft);
  const plan = useMemo(() => planOf(draft), [draft]);

  const another = () => {
    const next = turn + 1;
    setTurn(next);
    setDraft(proposal(ideas[next % ideas.length], draft.day));
  };
  const create = () => {
    if (!place) return;
    const outing: Outing = {
      ...draft,
      id: newId(),
      // Vide : la sortie porte le nom de son premier lieu, dans la langue de l'application.
      title: '',
      people: [],
      pack: [],
      note: '',
      updatedAt: new Date().toISOString(),
    };
    save.mutate(outing);
    haptics.success();
    toast(t.outing.created, 'check');
    router.replace({ pathname: '/outing/[id]', params: { id: outing.id } });
  };

  return (
    <Screen
      bleed
      header={<Header close title={wantsIdea ? t.home.surprise : t.outing.newTitle} />}
      footer={place ? <Button wide title={t.outing.create} onPress={create} /> : null}
    >
      <View style={styles.stack}>
        {place ? (
          <View style={styles.gutter}>
            <Picture band place={place} sign={{ size: 52, room: 200 }} style={styles.image}>
              <Button
                compact
                kind="glass"
                icon={wantsIdea ? 'redo' : undefined}
                title={wantsIdea ? t.outing.another : t.actions.change}
                onPress={wantsIdea ? another : () => setPicking(true)}
                style={styles.change}
              />
            </Picture>
            <Text variant="title" accessibilityRole="header" style={styles.name}>
              {of(place).name}
            </Text>
            <Text color="textSoft">{of(place).hook}</Text>
          </View>
        ) : (
          <View style={[styles.gutter, styles.pick]}>
            <Text variant="heading">{t.outing.pickPlace}</Text>
            <Button wide icon="map" title={t.notebook.find} onPress={() => setPicking(true)} />
          </View>
        )}
        <WhenFields value={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        {place ? (
          <View style={[styles.gutter, styles.plan]}>
            <Text variant="heading" accessibilityRole="header">
              {t.outing.plan}
            </Text>
            <Timeline from={draft.from} plan={plan} />
            {plan.long ? (
              <Text variant="small" color="warmText">
                {t.outing.longDay}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      <PlaceSheet
        visible={picking}
        title={t.outing.pickPlace}
        near={origin.point}
        onPick={(picked) => setDraft((d) => ({ ...single(picked, d.day < now ? now : d.day), from: d.from }))}
        onClose={() => setPicking(false)}
      />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  stack: { gap: space.xxl },
  gutter: { paddingHorizontal: space.xl },
  image: { height: 210, borderRadius: radius.card },
  change: { position: 'absolute', bottom: space.md, end: space.md },
  name: { marginTop: space.md },
  pick: { gap: space.lg, paddingTop: space.lg },
  plan: { gap: space.lg },
}));
