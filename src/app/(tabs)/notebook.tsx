import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, ErrorState, IconButton, ListSkeleton, Screen, Text, toast } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { useIsMember, useSession } from '@/features/auth/session';
import { useMe } from '@/features/auth/me';
import { browse } from '@/features/map/store';
import { Passport } from '@/features/notebook/components/Passport';
import { useSaved, useVisits } from '@/features/notebook/queries';
import { placeById, placesOf } from '@/features/places/catalogue';
import { PlaceRow } from '@/features/places/components/cards';
import { usePreferences } from '@/features/preferences/store';
import { useSuggestions, useWithdrawSuggestion } from '@/features/suggestions/queries';
import { useI18n } from '@/i18n';
import { today } from '@/lib/days';
import type { Suggestion } from '@/lib/domain';
import { callName } from '@/lib/names';
import { useClock } from '@/lib/useClock';
import { isDemo } from '@/services';

type Shelf = 'saved' | 'visited' | 'suggested';

export default function NotebookScreen() {
  const styles = useStyles();
  const { t, longDate } = useI18n();
  const now = useClock(today);
  const member = useIsMember();
  const { data: me } = useMe();
  const saved = useSaved();
  const visits = useVisits();
  const suggestions = useSuggestions();
  const [shelf, setShelf] = useState<Shelf>('saved');
  const current = { saved, visited: visits, suggested: suggestions }[shelf];
  const counts: Record<Shelf, number> = {
    saved: placesOf(saved.data ?? []).length,
    visited: visits.data?.length ?? 0,
    suggested: suggestions.data?.length ?? 0,
  };

  return (
    <Screen>
      <View style={styles.head}>
        <Text variant="display" accessibilityRole="header" style={styles.fill} numberOfLines={2} content={member}>
          {me ? t.notebook.hello(callName(me.name)) : t.notebook.title}
        </Text>
        <IconButton icon="settings" size={26} label={t.notebook.settings} onPress={() => router.push('/settings')} />
      </View>
      <View style={styles.stack}>
        <Passport visits={visits.data ?? []} />
        <View style={styles.section}>
          <View role="tablist" style={styles.tabs}>
            {(['saved', 'visited', 'suggested'] as const).map((name) => (
              <Chip
                key={name}
                role="tab"
                title={counts[name] ? `${t.notebook[name]} ${counts[name]}` : t.notebook[name]}
                selected={shelf === name}
                onPress={() => setShelf(name)}
              />
            ))}
          </View>
          {current.isPending ? (
            <ListSkeleton rows={2} />
          ) : current.error && !current.data ? (
            <ErrorState error={current.error} onRetry={() => void current.refetch()} />
          ) : !counts[shelf] ? (
            <Nothing shelf={shelf} />
          ) : (
            <View style={styles.list}>
              {shelf === 'saved'
                ? placesOf(saved.data ?? []).map((place) => <PlaceRow key={place.id} place={place} />)
                : null}
              {shelf === 'visited'
                ? visits.data?.map((visit) => {
                    const place = placeById(visit.placeId);
                    return place ? (
                      <PlaceRow
                        key={place.id}
                        place={place}
                        line={visit.note || undefined}
                        meta={longDate(visit.day, now)}
                      />
                    ) : null;
                  })
                : null}
              {shelf === 'suggested'
                ? suggestions.data?.map((suggestion) => <SuggestionRow key={suggestion.id} suggestion={suggestion} />)
                : null}
            </View>
          )}
          {shelf === 'suggested' && counts.suggested ? (
            <Button kind="secondary" icon="plus" title={t.notebook.suggest} onPress={() => router.push('/suggest')} />
          ) : null}
        </View>
        {member ? null : <KeepIt />}
      </View>
    </Screen>
  );
}

/** Une étagère vide dit comment la remplir, et y mène. */
function Nothing({ shelf }: { shelf: Shelf }) {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={styles.nothing}>
      <Text color="textSoft">
        {
          { saved: t.notebook.savedEmpty, visited: t.notebook.visitedEmpty, suggested: t.notebook.suggestedEmpty }[
            shelf
          ]
        }
      </Text>
      {shelf === 'suggested' ? (
        <Button compact kind="secondary" title={t.notebook.suggest} onPress={() => router.push('/suggest')} />
      ) : (
        <Button compact kind="secondary" title={t.notebook.find} onPress={() => browse({})} />
      )}
    </View>
  );
}

function SuggestionRow({ suggestion }: { suggestion: Suggestion }) {
  const styles = useStyles();
  const colors = useColors();
  const { t, region, kind, join } = useI18n();
  const withdraw = useWithdrawSuggestion();
  const status = isDemo ? t.suggest.statusDemo : t.suggest.status[suggestion.status];
  return (
    <View style={styles.suggestion}>
      <View style={styles.glyph}>
        <Icon name={suggestion.kind} size={26} color={colors.title} />
      </View>
      <View style={styles.fill}>
        <Text variant="item" content numberOfLines={2}>
          {suggestion.name}
        </Text>
        <Text variant="small" color="textSoft">
          {join(region(suggestion.region), kind(suggestion.kind))}
        </Text>
        <Text variant="smallStrong" color={suggestion.status === 'accepted' ? 'success' : 'accentText'}>
          {status}
        </Text>
      </View>
      {suggestion.status === 'received' ? (
        <IconButton
          icon="trash"
          size={20}
          color="textFaint"
          label={join(t.suggest.withdraw, suggestion.name)}
          onPress={() => {
            withdraw.mutate(suggestion.id);
            toast(t.visit.removed, 'check');
          }}
        />
      ) : null}
    </View>
  );
}

/** Le compte se propose, il ne se réclame pas : tout marche sans lui. */
function KeepIt() {
  const styles = useStyles();
  const { t } = useI18n();
  const known = usePreferences((s) => s.hadAccount);
  const ready = useSession((s) => s.status !== 'loading');
  if (!ready) return null;
  return (
    <View style={styles.keep}>
      <Text variant="item">{t.notebook.keepTitle}</Text>
      <Text variant="small" color="textSoft">
        {isDemo ? t.notebook.keepDemo : t.notebook.keepText}
      </Text>
      <View style={styles.keepActions}>
        <Button
          compact
          title={known ? t.auth.signIn : t.auth.signUp}
          onPress={() => router.push(known ? '/auth/sign-in' : '/auth/sign-up')}
        />
        <Button
          compact
          kind="plain"
          title={known ? t.auth.signUp : t.auth.signIn}
          onPress={() => router.push(known ? '/auth/sign-up' : '/auth/sign-in')}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 72, paddingTop: space.sm, marginEnd: -space.md },
  stack: { gap: space.xxl },
  section: { gap: space.lg },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  list: { gap: space.lg },
  nothing: { gap: space.md, alignItems: 'flex-start' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  glyph: {
    width: 58,
    height: 58,
    borderRadius: radius.field,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surface,
  },
  keep: { gap: space.xs, padding: space.xl, borderRadius: radius.card, backgroundColor: c.surfaceSoft },
  keepActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingTop: space.md },
}));
