import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, type TextInputInstance, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Chip,
  dismissOnDrag,
  EmptyState,
  IconButton,
  SearchField,
  Text,
  Touchable,
  useTabSpace,
} from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { fadeIn, fadeOut } from '@/design-system/motion';
import { makeStyles, useColors } from '@/design-system/theme';
import { MAX_WIDTH, radius, space } from '@/design-system/tokens';
import { FilterSheet } from '@/features/map/components/FilterSheet';
import { MapCanvas } from '@/features/map/components/MapCanvas';
import { setFilters, useBrowse } from '@/features/map/store';
import { placeById } from '@/features/places/catalogue';
import { openPlace, PlaceRow, useRoad } from '@/features/places/components/cards';
import { Picture } from '@/features/places/components/Picture';
import { useOrigin } from '@/features/places/origin';
import { countFilters, NO_FILTER, searchPlaces } from '@/features/places/search';
import { useI18n } from '@/i18n';
import { monthOf, today } from '@/lib/days';
import { KINDS, LIMITS, type Place } from '@/lib/domain';
import { useClock } from '@/lib/useClock';
import { useDebounced } from '@/lib/useDebounced';

/** Hauteur de la recherche et des envies, posées sur la carte. */
const TOP = 122;

export default function MapScreen() {
  const styles = useStyles();
  const { t, kind } = useI18n();
  const insets = useSafeAreaInsets();
  const tabs = useTabSpace();
  const { filters, view, picked, typing } = useBrowse();
  const { point } = useOrigin();
  const month = useClock(() => monthOf(today()));
  const [filtering, setFiltering] = useState(false);
  const field = useRef<TextInputInstance>(null);
  const q = useDebounced(filters.q, 150);
  const found = useMemo(() => searchPlaces({ ...filters, q }, point, month), [filters, month, point, q]);
  const active = countFilters(filters);
  const listed = view === 'list';

  useEffect(() => {
    if (!typing) return;
    // Une fois l'onglet affiché : un champ encore caché ne prend pas le focus.
    const timer = setTimeout(() => {
      useBrowse.setState({ typing: false });
      field.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [typing]);

  const pick = (id: string | null) => useBrowse.setState({ picked: id });
  const margins = useMemo(
    () => ({ top: insets.top + TOP, bottom: tabs + space.lg, side: space.xxl }),
    [insets.top, tabs],
  );
  const chosen = placeById(picked);

  return (
    <View style={styles.screen}>
      {listed ? (
        <FlatList
          data={found}
          keyExtractor={(place) => place.id}
          renderItem={({ item }) => <PlaceRow place={item} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={dismissOnDrag}
          contentContainerStyle={[
            styles.list,
            { paddingTop: insets.top + TOP + space.sm, paddingBottom: tabs + space.huge + space.xxl },
          ]}
          ListHeaderComponent={
            <Text variant="small" color="textSoft" accessibilityLiveRegion="polite">
              {found.length ? t.facts.places(found.length) : ''}
            </Text>
          }
          ListEmptyComponent={
            <EmptyState title={t.map.emptyTitle} text={t.map.emptyText}>
              <Button kind="secondary" title={t.map.reset} onPress={() => setFilters(NO_FILTER)} />
            </EmptyState>
          }
        />
      ) : (
        <MapCanvas
          places={found}
          picked={picked}
          onPick={pick}
          region={filters.region}
          origin={point}
          margins={margins}
        />
      )}

      <View
        pointerEvents="box-none"
        style={[styles.top, listed && styles.topSolid, { paddingTop: insets.top + space.md }]}
      >
        <View style={styles.search}>
          <View style={styles.fill}>
            <SearchField
              ref={field}
              label={t.map.search}
              value={filters.q}
              maxLength={LIMITS.queryMax}
              onChangeText={(text) => setFilters({ q: text })}
            />
          </View>
          <View>
            <IconButton
              filled
              icon="filter"
              label={active ? t.map.filtersOn(active) : t.map.filters}
              aria-haspopup="dialog"
              onPress={() => setFiltering(true)}
              style={styles.filter}
            />
            {active ? (
              <View pointerEvents="none" style={styles.badge}>
                <Text variant="tab" color="onWarm" align="center" maxScale={1} maxFontSizeMultiplier={1}>
                  {active}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.kinds}
          contentContainerStyle={styles.kindsRow}
        >
          <Chip title={t.map.all} selected={!filters.kinds.length} onPress={() => setFilters({ kinds: [] })} />
          {KINDS.map((code) => {
            const on = filters.kinds.length === 1 && filters.kinds[0] === code;
            return (
              <Chip
                key={code}
                icon={code}
                title={kind(code)}
                selected={filters.kinds.includes(code)}
                onPress={() => setFilters({ kinds: on ? [] : [code] })}
              />
            );
          })}
        </ScrollView>
      </View>

      <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: tabs + space.md }]}>
        {!listed && chosen ? (
          <Preview key={chosen.id} place={chosen} />
        ) : !listed && !found.length ? (
          <View style={styles.none}>
            <Text variant="label" color="title" align="center">
              {t.map.emptyTitle}
            </Text>
            <Button compact kind="secondary" title={t.map.reset} onPress={() => setFilters(NO_FILTER)} />
          </View>
        ) : (
          <Button
            compact
            icon={listed ? 'map' : 'list'}
            title={listed ? t.map.map : t.map.list}
            onPress={() => useBrowse.setState({ view: listed ? 'map' : 'list', picked: null })}
            style={styles.toggle}
          />
        )}
      </View>
      {listed ? null : (
        <Text variant="tab" color="textFaint" style={[styles.credit, { bottom: tabs + space.xs }]} maxScale={1}>
          {t.map.credit}
        </Text>
      )}

      <FilterSheet
        visible={filtering}
        onClose={() => setFiltering(false)}
        filters={filters}
        onChange={setFilters}
        count={found.length}
      />
    </View>
  );
}

/** Lieu touché : assez pour décider d'ouvrir sa page. */
function Preview({ place }: { place: Place }) {
  const styles = useStyles();
  const colors = useColors();
  const { t, of, join } = useI18n();
  const { text } = useRoad(place);
  const line = join(text, place.paid === false && t.facts.free);
  return (
    <Animated.View entering={fadeIn} exiting={fadeOut} style={styles.preview}>
      <Touchable
        label={join(of(place).name, of(place).hook, line)}
        feedback="press"
        onPress={() => openPlace(place)}
        style={styles.previewRow}
      >
        <Picture small place={place} style={styles.previewImage} />
        <View style={styles.fill}>
          <Text variant="item" numberOfLines={1}>
            {of(place).name}
          </Text>
          <Text variant="small" color="textSoft" numberOfLines={2}>
            {of(place).hook}
          </Text>
          <Text variant="smallStrong" color="accentText" numberOfLines={1}>
            {line}
          </Text>
        </View>
        <Icon name="forward" size={20} color={colors.textFaint} />
      </Touchable>
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  fill: { flex: 1 },
  list: {
    paddingHorizontal: space.xl,
    gap: space.lg,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    flexGrow: 1,
  },
  top: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    gap: space.sm + 2,
    paddingBottom: space.sm,
  },
  topSolid: { backgroundColor: c.background },
  search: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
    width: '100%',
    maxWidth: MAX_WIDTH,
  },
  filter: { width: 50, height: 50 },
  badge: {
    position: 'absolute',
    top: -2,
    end: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.warmStrong,
  },
  kinds: { width: '100%', maxWidth: MAX_WIDTH, flexGrow: 0 },
  kindsRow: { gap: space.sm, paddingHorizontal: space.xl },
  bottom: { position: 'absolute', bottom: 0, start: 0, end: 0, alignItems: 'center', paddingHorizontal: space.lg },
  toggle: { alignSelf: 'center', minHeight: 48, paddingHorizontal: space.xl, boxShadow: `0 4px 12px ${c.shadow}` },
  none: {
    gap: space.sm,
    alignItems: 'center',
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: c.surface,
  },
  credit: { position: 'absolute', start: space.lg },
  preview: {
    width: '100%',
    maxWidth: MAX_WIDTH - 2 * space.lg,
    borderRadius: 24,
    backgroundColor: c.surface,
    boxShadow: `0 8px 22px ${c.shadow}`,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.sm + 2,
    paddingEnd: space.md,
  },
  previewImage: { width: 84, height: 96, borderRadius: 16 },
}));
