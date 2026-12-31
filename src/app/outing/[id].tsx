import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import {
  Banner,
  Button,
  CardSkeleton,
  Chip,
  Confirm,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  Row,
  Rows,
  Screen,
  Sheet,
  Text,
  TextField,
  toast,
  Touchable,
} from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { RouteMap } from '@/features/map/components/RouteMap';
import { asksWhich, openCalendar } from '@/features/outings/calendar';
import { titleOf } from '@/features/outings/components/OutingCard';
import { BreakSheet, PlaceSheet, StopSheet } from '@/features/outings/components/sheets';
import { Timeline } from '@/features/outings/components/Timeline';
import { WhenFields } from '@/features/outings/components/WhenFields';
import { eventOf, googleOf } from '@/features/outings/event';
import { breakFor, planOf, shortest, stopAt } from '@/features/outings/plan';
import { useOuting, useRemoveOuting } from '@/features/outings/queries';
import { messageOf } from '@/features/outings/share';
import { TOWNS } from '@/features/places/roads';
import { useI18n } from '@/i18n';
import { oneLine } from '@/lib/clean';
import { today } from '@/lib/days';
import { LIMITS, type Outing, type Stop } from '@/lib/domain';
import { haptics } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { dayRoute, openLink } from '@/lib/links';
import { shareText } from '@/lib/share';
import { capital } from '@/lib/typeset';
import { useClock } from '@/lib/useClock';

export default function OutingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const { outing, change, isPending, error, refetch } = useOuting(id);
  if (outing) return <Details outing={outing} change={change} />;
  return (
    <Screen header={<Header />}>
      {isPending ? (
        <CardSkeleton count={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <EmptyState title={t.errors.notFoundTitle} text={t.errors.outingGone}>
          <Button title={t.outings.create} onPress={() => router.replace('/outing/new')} />
        </EmptyState>
      )}
    </Screen>
  );
}

type Open = 'when' | 'name' | 'place' | 'break' | 'stop' | 'calendar' | 'remove' | null;

interface DetailsProps {
  outing: Outing;
  change: ReturnType<typeof useOuting>['change'];
}

function Details({ outing, change }: DetailsProps) {
  const styles = useStyles();
  const colors = useColors();
  const i18n = useI18n();
  const { t, of, join, longDate, nearDate, clock } = i18n;
  const now = useClock(today);
  const [open, setOpen] = useState<Open>(null);
  const [stopId, setStopId] = useState<string | null>(null);
  const title = titleOf(outing, i18n);
  const [name, setName] = useState(title);
  const [person, setPerson] = useState('');
  const [thing, setThing] = useState('');
  // Le champ garde sa propre copie : la sortie revient avec un temps de retard, et mangerait des lettres.
  const [note, setNote] = useState(outing.note);
  const remove = useRemoveOuting();
  const close = () => setOpen(null);

  const plan = useMemo(() => planOf(outing), [outing]);
  const places = plan.stops.flatMap(({ place }) => (place ? [place] : []));
  const better = useMemo(() => {
    const stops = shortest(outing);
    const shorter = planOf({ ...outing, stops }).km < planOf(outing).km;
    return shorter ? stops : null;
  }, [outing]);
  const index = outing.stops.findIndex((stop) => stop.id === stopId);
  const full = outing.stops.length >= LIMITS.stopsMax;
  const left = outing.pack.filter((item) => !item.done).length;

  const setStops = (update: (stops: readonly Stop[]) => readonly Stop[]) =>
    change((current) => ({ stops: update(current.stops) }));
  const moveStop = (by: -1 | 1) =>
    setStops((stops) => {
      const at = stops.findIndex((stop) => stop.id === stopId);
      const next = [...stops];
      const [stop] = next.splice(at, 1);
      next.splice(at + by, 0, stop!);
      return next;
    });
  const addPerson = () => {
    const who = oneLine(person);
    if (!who) return;
    change(({ people }) => ({ people: [...people.filter((p) => p !== who), who].slice(0, LIMITS.peopleMax) }));
    setPerson('');
  };
  const addThing = (text: string) => {
    const what = oneLine(text);
    if (!what) return;
    change(({ pack }) =>
      pack.some((item) => item.text === what) || pack.length >= LIMITS.packMax
        ? {}
        : { pack: [...pack, { id: newId(), text: what, done: false }] },
    );
    setThing('');
  };

  const send = async () => {
    const result = await shareText(messageOf(outing, i18n));
    if (result === 'copied') toast(t.outing.copied, 'check');
    if (result === 'failed') toast(t.errors.unknown, 'alert');
  };
  const event = () => eventOf({ ...outing, title }, places[0] ? of(places[0]).name : '', messageOf(outing, i18n));
  const toCalendar = async () => {
    close();
    if (!(await openCalendar(event()))) toast(t.errors.unknown, 'alert');
  };

  return (
    <Screen
      bleed
      header={
        <Header
          actions={<IconButton icon="trash" size={22} label={t.outing.remove} onPress={() => setOpen('remove')} />}
        />
      }
      footer={
        <View style={styles.actions}>
          <Button
            icon="share"
            title={t.outing.send}
            accessibilityLabel={t.outing.sendAll}
            onPress={() => void send()}
            style={styles.fill}
          />
          <Button
            kind="secondary"
            icon="outings"
            title={t.outing.calendarShort}
            accessibilityLabel={t.outing.calendar}
            onPress={() => (asksWhich ? setOpen('calendar') : void toCalendar())}
          />
        </View>
      }
    >
      <View style={styles.stack}>
        <View style={styles.gutter}>
          <Touchable
            label={join(title, t.outing.name)}
            content={title}
            onPress={() => setOpen('name')}
            style={styles.title}
          >
            <Text variant="title" content accessibilityRole="header" style={styles.shrink}>
              {title}
            </Text>
            <Icon name="edit" size={20} color={colors.textFaint} />
          </Touchable>
          <Touchable
            label={join(longDate(outing.day, now), nearDate(outing.day, now), t.actions.change)}
            aria-haspopup="dialog"
            onPress={() => setOpen('when')}
            style={styles.when}
          >
            <Icon name="outings" size={20} color={colors.accentText} />
            <Text variant="label" color="accentText" style={styles.shrink}>
              {capital(join(longDate(outing.day, now), nearDate(outing.day, now)))}
            </Text>
          </Touchable>
        </View>

        <View style={styles.gutter}>
          <RouteMap home={TOWNS[outing.from]} stops={places} />
        </View>

        <View style={[styles.gutter, styles.section]}>
          <Text variant="heading" accessibilityRole="header">
            {t.outing.plan}
          </Text>
          <Timeline
            from={outing.from}
            plan={plan}
            onStop={(stop) => {
              setStopId(stop.id);
              setOpen('stop');
            }}
          />
          {plan.sunset !== null ? (
            <View style={styles.sunset}>
              <Icon name="sunset" size={22} color={colors.warmText} />
              <Text variant="small" color="textSoft">
                {t.outing.sunset(clock(plan.sunset))}
              </Text>
            </View>
          ) : null}
          {plan.long ? <Banner icon="alert">{t.outing.longDay}</Banner> : null}
          <View style={styles.adds}>
            <Chip
              icon="plus"
              title={t.outing.addPlace}
              onPress={() => (full ? toast(t.errors.tooMany, 'alert') : setOpen('place'))}
            />
            <Chip
              icon="cup"
              title={t.outing.addBreak}
              onPress={() => (full ? toast(t.errors.tooMany, 'alert') : setOpen('break'))}
            />
            {better ? (
              <Chip
                icon="route"
                title={t.outing.shorten}
                onPress={() => {
                  setStops(() => better);
                  toast(t.outing.shortened, 'check');
                }}
              />
            ) : null}
          </View>
          {places.length ? (
            <Row
              icon="map"
              color="title"
              title={t.outing.route}
              onPress={() =>
                void openLink(dayRoute(TOWNS[outing.from], places)).then((ok) => ok || toast(t.errors.unknown, 'alert'))
              }
            />
          ) : null}
        </View>

        <View style={[styles.gutter, styles.section]}>
          <Text variant="heading" accessibilityRole="header">
            {t.outing.people}
          </Text>
          {outing.people.length ? (
            <View style={styles.adds}>
              {outing.people.map((who) => (
                <View key={who} style={styles.person}>
                  <Text variant="smallStrong" color="title" content>
                    {who}
                  </Text>
                  <IconButton
                    icon="close"
                    size={16}
                    label={join(t.actions.remove, who)}
                    onPress={() => change(({ people }) => ({ people: people.filter((p) => p !== who) }))}
                    style={styles.personRemove}
                  />
                </View>
              ))}
            </View>
          ) : null}
          <AddField
            label={t.outing.addPerson}
            value={person}
            onChangeText={setPerson}
            onAdd={addPerson}
            max={LIMITS.nameMax}
          />
        </View>

        <View style={[styles.gutter, styles.section]}>
          <View style={styles.packHead}>
            <Text variant="heading" accessibilityRole="header" style={styles.shrink}>
              {t.outing.pack}
            </Text>
            {outing.pack.length ? (
              <Text variant="small" color={left ? 'textSoft' : 'success'}>
                {t.outing.packLeft(left)}
              </Text>
            ) : null}
          </View>
          <View>
            {outing.pack.map((item, i) => (
              <View key={item.id} style={[styles.item, i > 0 && styles.line]}>
                <Touchable
                  label={item.text}
                  content={item.text}
                  accessibilityRole="checkbox"
                  aria-checked={item.done}
                  onPress={() => {
                    haptics.select();
                    change(({ pack }) => ({ pack: pack.map((p) => (p.id === item.id ? { ...p, done: !p.done } : p)) }));
                  }}
                  style={styles.itemMain}
                >
                  <View style={[styles.box, item.done && styles.boxOn]}>
                    {item.done ? <Icon name="check" size={16} color={colors.onPrimary} /> : null}
                  </View>
                  <Text
                    content
                    color={item.done ? 'textFaint' : 'text'}
                    style={[styles.shrink, item.done && styles.struck]}
                  >
                    {item.text}
                  </Text>
                </Touchable>
                <IconButton
                  icon="close"
                  size={18}
                  color="textFaint"
                  label={join(t.actions.remove, item.text)}
                  onPress={() => change(({ pack }) => ({ pack: pack.filter((p) => p.id !== item.id) }))}
                />
              </View>
            ))}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.ideas}
            contentContainerStyle={styles.ideasRow}
          >
            {t.outing.packIdeas
              .filter((idea) => !outing.pack.some((item) => item.text === idea))
              .map((idea) => (
                <Chip key={idea} icon="plus" title={idea} onPress={() => addThing(idea)} />
              ))}
          </ScrollView>
          <AddField
            label={t.outing.packAdd}
            value={thing}
            onChangeText={setThing}
            onAdd={() => addThing(thing)}
            max={LIMITS.labelMax}
          />
        </View>

        <View style={[styles.gutter, styles.section]}>
          <TextField
            testID="note"
            label={t.outing.note}
            example={t.outing.noteHint}
            value={note}
            onChangeText={(text) => {
              setNote(text);
              change({ note: text });
            }}
            multiline
            maxLength={LIMITS.noteMax}
          />
        </View>
      </View>

      <Sheet visible={open === 'when'} title={t.outing.whenTitle} onClose={close}>
        <View style={styles.inSheet}>
          <WhenFields value={outing} onChange={change} />
        </View>
      </Sheet>
      <Sheet visible={open === 'name'} title={t.outing.name} onClose={close}>
        <TextField label={t.outing.name} labelHidden value={name} onChangeText={setName} maxLength={LIMITS.titleMax} />
        <Button
          wide
          title={t.actions.save}
          disabled={oneLine(name).length < LIMITS.titleMin}
          onPress={() => {
            if (oneLine(name) !== title) change({ title: oneLine(name) });
            close();
          }}
        />
      </Sheet>
      <PlaceSheet
        visible={open === 'place'}
        title={t.outing.addPlaceTitle}
        near={places.at(-1) ?? TOWNS[outing.from]}
        without={places.map((place) => place.id)}
        onPick={(place) => setStops((stops) => [...stops, stopAt(place)])}
        onClose={close}
      />
      <BreakSheet
        visible={open === 'break'}
        onAdd={(label, minutes) => setStops((stops) => [...stops, breakFor(label, minutes)])}
        onClose={close}
      />
      <StopSheet
        visible={open === 'stop'}
        stop={outing.stops[index] ?? null}
        first={index === 0}
        last={index === outing.stops.length - 1}
        onChange={(patch) =>
          setStops((stops) => stops.map((stop) => (stop.id === stopId ? { ...stop, ...patch } : stop)))
        }
        onMove={moveStop}
        onRemove={() => setStops((stops) => stops.filter((stop) => stop.id !== stopId))}
        onClose={close}
      />
      <Sheet visible={open === 'calendar'} title={t.outing.calendarTitle} onClose={close}>
        <Rows>
          <Row title={t.outing.calendarPhone} onPress={() => void toCalendar()} />
          <Row
            title={t.outing.calendarGoogle}
            onPress={() => {
              close();
              void openLink(googleOf(event())).then((ok) => ok || toast(t.errors.unknown, 'alert'));
            }}
          />
        </Rows>
      </Sheet>
      <Confirm
        visible={open === 'remove'}
        title={t.outing.removeTitle}
        text={t.outing.removeText}
        action={t.outing.remove}
        onConfirm={() => {
          remove.mutate(outing.id);
          close();
          router.dismissTo('/outings');
          toast(t.outing.removed, 'check');
        }}
        onClose={close}
      />
    </Screen>
  );
}

interface AddFieldProps {
  label: string;
  value: string;
  max: number;
  onChangeText: (text: string) => void;
  onAdd: () => void;
}

/** Une ligne qu'on ajoute : la touche Entrée fait comme le bouton, et le champ reste prêt pour la suivante. */
function AddField({ label, value, max, onChangeText, onAdd }: AddFieldProps) {
  const { t } = useI18n();
  return (
    <TextField
      label={label}
      labelHidden
      example={label}
      value={value}
      maxLength={max}
      onChangeText={onChangeText}
      onSubmitEditing={onAdd}
      submitBehavior="submit"
      returnKeyType="done"
      trailing={value.trim() ? <IconButton icon="plus" size={22} label={t.actions.add} onPress={onAdd} /> : undefined}
    />
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  stack: { gap: space.xxl + space.xs },
  gutter: { paddingHorizontal: space.xl },
  section: { gap: space.md },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, minHeight: 44 },
  when: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 },
  sunset: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  adds: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Les idées défilent sur une ligne, jusqu'aux bords de l'écran.
  ideas: { marginHorizontal: -space.xl },
  ideasRow: { gap: space.sm, paddingHorizontal: space.xl },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    paddingStart: space.lg,
    minHeight: 44,
  },
  personRemove: { width: 40, height: 44 },
  packHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  item: { flexDirection: 'row', alignItems: 'center' },
  line: { borderTopWidth: 1, borderTopColor: c.line },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 50 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: c.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: c.primary, borderColor: c.primary },
  struck: { textDecorationLine: 'line-through' },
  actions: { flexDirection: 'row', gap: space.sm + 2 },
  inSheet: { marginHorizontal: -space.xl },
}));
