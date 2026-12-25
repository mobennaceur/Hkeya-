import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, Platform, ScrollView, View } from 'react-native';

import { Banner, Button, Chip, EmptyState, ErrorState, IconButton, ListSkeleton, type Option, Options, Plate, Screen, Sheet, Spinner, Text, TextField, Touchable } from '@/design-system/components'; // prettier-ignore
import { makeStyles, useColors } from '@/design-system/theme';
import { Tile } from '@/design-system/tile/Tile';
import { GROUT, space } from '@/design-system/tokens';
import { usePreferences } from '@/features/preferences/store';
import { DemoMark } from '@/features/settings/components/DemoMark';
import { StoryRow } from '@/features/stories/components/StoryRow';
import { useThird } from '@/features/stories/components/TileBand';
import { useStories } from '@/features/stories/queries';
import { LOCALES, useI18n } from '@/i18n';
import { type Lang, LANGS, REGIONS, type RegionCode, type ThemeCode, THEMES } from '@/lib/domain';
import { useDebounced } from '@/lib/useDebounced';
import type { StoryLength, StorySort } from '@/services';

/** Les filtres vivent dans l'adresse de l'écran : un lien `hkeya://explore?theme=bhar` ouvre directement la bonne liste. */
type Filters = { theme?: ThemeCode; region?: RegionCode; lang?: Lang; length?: StoryLength; sort?: StorySort };
type Dimension = keyof Filters;

const LENGTHS = ['short', 'medium', 'long'] as const satisfies readonly StoryLength[];
const CLEARED = { theme: undefined, region: undefined, lang: undefined, length: undefined, sort: undefined };

/** Carreaux choisis pour que le mur des thèmes soit équilibré en couleurs. */
const THEME_SEEDS: Record<ThemeCode, number> = {
  khrafa: 1,
  dhikra: 0,
  houma: 1,
  koujina: 1,
  bhar: 0,
  ghorba: 1,
  ousoura: 0,
  dohk: 2,
  koura: 1,
};

/** Une valeur d'adresse n'est retenue que si l'application la connaît. */
const known = <T extends string>(list: readonly T[], value: string | undefined): T | undefined =>
  list.find((x) => x === value);

export default function Explore() {
  const { t } = useI18n();
  const styles = useStyles();
  const colors = useColors();
  const params = useLocalSearchParams<Record<Dimension, string>>();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<Dimension | null>(null);
  /** La personne a demandé à voir plus loin que ses langues habituelles, pour cette recherche seulement. */
  const [everywhere, setEverywhere] = useState(false);
  const q = useDebounced(text.trim());
  const listenLangs = usePreferences((s) => s.listenLangs);

  const filters: Filters = {
    theme: known(THEMES, params.theme),
    region: known(REGIONS, params.region),
    lang: known(LANGS, params.lang),
    length: known(LENGTHS, params.length),
    sort: params.sort === 'thanked' ? 'thanked' : undefined,
  };
  const filtered = Object.values(filters).some(Boolean);
  const searching = q !== '' || filtered;
  // Chercher un mot, c'est chercher une histoire précise : on ne la cache pas parce qu'elle est dite dans une autre langue.
  const byLangs = !filters.lang && !q && !everywhere && listenLangs.length < LANGS.length;
  const langs = filters.lang ? [filters.lang] : byLangs ? listenLangs : undefined;
  const query = useStories({ ...filters, q, langs, sort: filters.sort ?? 'recent' }, searching);

  const set = (patch: Filters) => router.setParams(patch);
  const clear = useCallback(() => {
    setText('');
    setEverywhere(false);
    router.setParams(CLEARED);
  }, []);

  // Depuis une liste, « retour » ramène au mur des thèmes, pas à l'accueil. Un second appui sur l'onglet aussi.
  useFocusEffect(
    useCallback(() => {
      if (!searching || Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        clear();
        return true;
      });
      return () => subscription.remove();
    }, [clear, searching]),
  );
  const navigation = useNavigation();
  useEffect(
    () => navigation.addListener('tabPress' as never, () => navigation.isFocused() && clear()),
    [clear, navigation],
  );

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        {searching ? <IconButton icon="back" label={t.actions.back} onPress={clear} style={styles.backToWall} /> : null}
        <Text variant="title" accessibilityRole="header" style={styles.title}>
          {t.explore.title}
        </Text>
        <DemoMark />
      </View>
      <TextField
        label={t.explore.searchLabel}
        labelHidden
        example={t.explore.searchHint}
        icon="explore"
        value={text}
        onChangeText={setText}
        returnKeyType="search"
        autoCorrect={false}
        trailing={
          text ? (
            <IconButton
              icon="close"
              size={18}
              label={t.actions.clear}
              onPress={() => setText('')}
              style={styles.clear}
            />
          ) : null
        }
      />
    </View>
  );

  return (
    <Screen bleed scroll={false} header={header}>
      <FilterChips filters={filters} onOpen={setOpen} onClear={searching ? clear : undefined} />
      {searching ? (
        <FlatList
          data={query.stories}
          keyExtractor={(s) => s.id}
          renderItem={({ item, index }) => <StoryRow story={item} queue={query.stories.slice(index + 1)} />}
          contentContainerStyle={styles.results}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
          }}
          ListHeaderComponent={
            query.stories.length ? (
              <View style={styles.countRow}>
                {query.isError ? <Banner icon="offline">{t.errors.offlineBanner}</Banner> : null}
                <Text variant="small" color="textSoft" accessibilityLiveRegion="polite">
                  {t.explore.results(query.stories.length, query.hasNextPage)}
                </Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            query.isPending ? (
              <ListSkeleton />
            ) : query.isError ? (
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            ) : (
              <EmptyState
                title={t.explore.noResultTitle}
                text={byLangs ? t.explore.hiddenByLangs : t.explore.noResultText}
                picture={<Tile motif={filters.theme ?? 'houma'} seed={1} size={104} progress={0} />}
              >
                {byLangs ? <Button title={t.explore.allLangs} onPress={() => setEverywhere(true)} /> : null}
                <Button
                  kind={byLangs ? 'secondary' : 'primary'}
                  title={t.explore.clearFilters}
                  onPress={clear}
                  style={styles.centered}
                />
                <Button kind="quiet" title={t.explore.tellFirst} onPress={() => router.navigate('/record')} />
              </EmptyState>
            )
          }
          ListFooterComponent={
            query.isFetchingNextPage ? <Spinner color={colors.accent} label={t.actions.loading} /> : undefined
          }
        />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.browse}>
          <Text variant="heading" accessibilityRole="header" style={styles.sectionTitle}>
            {t.explore.byTheme}
          </Text>
          <ThemeWall onSelect={(theme) => set({ theme })} />
          <Text variant="heading" accessibilityRole="header" style={styles.sectionTitle}>
            {t.explore.byPlace}
          </Text>
          <RegionPlates onSelect={(region) => set({ region })} />
        </ScrollView>
      )}
      <FilterSheet dimension={open} filters={filters} onClose={() => setOpen(null)} onChange={set} />
    </Screen>
  );
}

function FilterChips({
  filters,
  onOpen,
  onClear,
}: {
  filters: Filters;
  onOpen: (d: Dimension) => void;
  onClear?: () => void;
}) {
  const { t, theme, region, isRTL } = useI18n();
  const styles = useStyles();
  const chips: [Dimension, string][] = [
    ['theme', filters.theme ? theme(filters.theme) : t.explore.theme],
    ['lang', filters.lang ? t.langs[filters.lang] : t.explore.lang],
    ['region', filters.region ? region(filters.region) : t.explore.region],
    ['length', filters.length ? t.explore[filters.length] : t.explore.length],
    ['sort', filters.sort ? t.explore[filters.sort] : t.explore.sort],
  ];
  // Les filtres actifs passent devant : on les voit sans faire défiler.
  chips.sort((a, b) => Number(!!filters[b[0]]) - Number(!!filters[a[0]]));
  return (
    <ScrollView
      // Remontée quand le sens de lecture change : Android laisserait la rangée à son autre bout, le premier filtre caché.
      key={isRTL ? 'rtl' : 'ltr'}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.chips}
      contentContainerStyle={styles.chipsContent}
    >
      {onClear ? <Chip title={t.actions.clear} icon="close" onPress={onClear} /> : null}
      {chips.map(([dimension, title]) => (
        <Chip
          key={dimension}
          title={title}
          icon="down"
          selected={!!filters[dimension]}
          onPress={() => onOpen(dimension)}
        />
      ))}
    </ScrollView>
  );
}

function FilterSheet({
  dimension,
  filters,
  onChange,
  onClose,
}: {
  dimension: Dimension | null;
  filters: Filters;
  onChange: (patch: Filters) => void;
  onClose: () => void;
}) {
  const { t, theme, region } = useI18n();
  const e = t.explore;
  // La feuille garde son contenu pendant qu'elle redescend.
  const [last, setLast] = useState<Dimension>('theme');
  if (dimension && dimension !== last) setLast(dimension);

  const options: Record<Dimension, Option<string | null>[]> = {
    theme: [{ value: null, title: e.anyTheme }, ...THEMES.map((c) => ({ value: c, title: theme(c), picture: <Tile motif={c} seed={THEME_SEEDS[c]} size={36} /> }))],
    lang: [{ value: null, title: e.anyLang }, ...LANGS.map((c) => ({ value: c, title: t.langs[c] }))],
    region: [{ value: null, title: e.anyRegion }, ...REGIONS.map((c) => ({ value: c, title: region(c) }))],
    length: [{ value: null, title: e.anyLength }, ...LENGTHS.map((c) => ({ value: c, title: e[c] }))],
    sort: [{ value: null, title: e.recent }, { value: 'thanked', title: e.thanked }],
  }; // prettier-ignore

  return (
    <Sheet visible={dimension !== null} title={e[last]} onClose={onClose}>
      <Options
        label={e[last]}
        options={options[last]}
        selected={filters[last] ?? null}
        onSelect={(value) => {
          onChange({ [last]: value ?? undefined });
          onClose();
        }}
      />
    </Sheet>
  );
}

/** Les neuf envies, posées comme un pan de mur. */
function ThemeWall({ onSelect }: { onSelect: (theme: ThemeCode) => void }) {
  const styles = useStyles();
  const third = useThird();
  const { theme } = useI18n();
  return (
    <View style={styles.wall}>
      {THEMES.map((code) => (
        <Touchable
          key={code}
          label={theme(code)}
          feedback="select"
          onPress={() => onSelect(code)}
          style={[styles.theme, { width: third }]}
        >
          <Tile motif={code} seed={THEME_SEEDS[code]} size={third} rounded={0} />
          <Text variant="smallStrong" align="center" numberOfLines={1} style={styles.themeName}>
            {theme(code)}
          </Text>
        </Touchable>
      ))}
    </View>
  );
}

/** Plaques de rue bilingues, l'arabe au-dessus, comme aux coins des rues tunisiennes. */
function RegionPlates({ onSelect }: { onSelect: (region: RegionCode) => void }) {
  const styles = useStyles();
  const { region } = useI18n();
  return (
    <View style={styles.plates}>
      {REGIONS.map((code) => (
        <Touchable
          key={code}
          label={region(code)}
          feedback="select"
          onPress={() => onSelect(code)}
          style={styles.plate}
        >
          <Plate second={LOCALES.fr.messages.regions[code]}>{LOCALES.ar.messages.regions[code]}</Plate>
        </Touchable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  header: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  backToWall: { marginStart: -space.md },
  title: { flex: 1 },
  centered: { alignSelf: 'center' },
  clear: { marginEnd: -space.md },
  chips: { flexGrow: 0, flexShrink: 0 },
  chipsContent: { paddingHorizontal: space.xl, paddingVertical: space.md, gap: space.sm },
  results: { paddingHorizontal: space.xl, paddingBottom: space.xxl, flexGrow: 1 },
  countRow: { gap: space.sm, paddingBottom: space.xs },
  browse: { paddingBottom: space.xxl },
  sectionTitle: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.md },
  wall: { flexDirection: 'row', flexWrap: 'wrap', gap: GROUT, backgroundColor: c.line },
  theme: { backgroundColor: c.surface },
  themeName: { paddingVertical: space.sm + 1, paddingHorizontal: space.xs },
  plates: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.md,
    rowGap: space.xs,
    paddingHorizontal: space.xl,
  },
  plate: { minHeight: 48, justifyContent: 'center' },
}));
