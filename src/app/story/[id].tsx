import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, ConfirmBody, ErrorState, goBack, Header, IconButton, Plate, Row, Screen, Sheet, type SheetSteps, Text, toast, useSheetSteps } from '@/design-system/components'; // prettier-ignore
import { Tile } from '@/design-system/tile/Tile';
import { space } from '@/design-system/tokens';
import { withAccount } from '@/features/auth/gate';
import { isMember, useSession } from '@/features/auth/session';
import { shareOf, useStoryProgress } from '@/features/library/progress';
import { MiniPlayer } from '@/features/player/components/MiniPlayer';
import { player, playOrToggle, usePlayer } from '@/features/player/store';
import { useListenLabel } from '@/features/player/useListenLabel';
import { BlockForm } from '@/features/safety/components/BlockForm';
import { ReportForm } from '@/features/safety/components/ReportForm';
import { FeaturedSkeleton } from '@/features/stories/components/Featured';
import { StoryActions } from '@/features/stories/components/StoryActions';
import { StoryRow } from '@/features/stories/components/StoryRow';
import { TellerLine } from '@/features/stories/components/TellerLine';
import { TileBand } from '@/features/stories/components/TileBand';
import { useRemoveStory, useStories, useStory } from '@/features/stories/queries';
import { LOCALES, useAgo, useI18n } from '@/i18n';
import type { RegionCode, Story } from '@/lib/domain';
import { normalize } from '@/lib/search';
import { useOnScreen } from '@/lib/useOnScreen';
import { isAppError } from '@/services/errors';

export default function StoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useStory(id);
  // Retirée depuis la dernière visite : la copie gardée en mémoire ne doit pas la faire survivre.
  const gone = isAppError(query.error, 'notFound');
  if (query.data && !gone) return <StoryScreen story={query.data} />;
  return (
    <Screen bleed header={<Header />}>
      {query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : <FeaturedSkeleton />}
    </Screen>
  );
}

/** « Le Kef » à côté de la plaque du Kef ne dit rien de plus, quelle que soit la langue où il est écrit. */
const isRegionName = (region: RegionCode, place: string) =>
  Object.values(LOCALES).some((l) => normalize(l.messages.regions[region]) === normalize(place));

function StoryScreen({ story }: { story: Story }) {
  const { t, clock, theme } = useI18n();
  const published = useAgo(story.publishedAt);
  const menu = useSheetSteps<MenuStep>('menu');
  const [textOpen, setTextOpen] = useState(false);
  const userId = useSession((s) => s.session?.userId);
  const mine = userId === story.teller.id;
  const share = shareOf(useStoryProgress(story.id), story.durationMs);
  const listen = useListenLabel(story);
  const status = usePlayer((s) => (s.story?.id === story.id ? s.status : 'idle'));
  const playing = status === 'playing' || status === 'loading';
  const related = useStories({ theme: story.theme }).stories.filter((s) => s.id !== story.id);

  const side = (offset: number) => (
    <Tile motif={story.theme} seed={story.tileSeed + offset} size="100%" rounded={0} progress={share === 1 ? 1 : 0} />
  );

  return (
    <Screen
      bleed
      header={<Header actions={<IconButton icon="more" label={t.actions.more} onPress={() => menu.open()} />} />}
      dock={<MiniPlayer />}
    >
      <TileBand
        big={<Tile motif={story.theme} seed={story.tileSeed} size="100%" rounded={0} />}
        top={side(1)}
        bottom={side(2)}
      />

      <View style={styles.block}>
        <Text variant="hero" accessibilityRole="header" content>
          {story.title}
        </Text>
        <View style={styles.meta}>
          {story.region ? (
            <Plate second={LOCALES.fr.messages.regions[story.region]}>
              {LOCALES.ar.messages.regions[story.region]}
            </Plate>
          ) : story.place ? (
            <Plate>{story.place}</Plate>
          ) : null}
          {story.region && story.place && !isRegionName(story.region, story.place) ? (
            <Text variant="small" color="textSoft" content>
              {story.place}
            </Text>
          ) : null}
          <Text variant="small" color="textSoft">
            {theme(story.theme)}
          </Text>
          <Text variant="small" color="textSoft">
            {t.langs[story.lang]}
          </Text>
          <Text variant="small" color="textFaint">
            {published}
          </Text>
        </View>

        <View style={styles.listen}>
          <Button
            title={listen}
            icon={playing ? 'pause' : 'play'}
            onPress={() => playOrToggle(story, { queue: related })}
          />
          <Text color="textSoft">{clock(story.durationMs)}</Text>
        </View>

        {story.summary ? <Text content>{story.summary}</Text> : null}
        {story.isSample ? <Banner>{t.story.sample}</Banner> : null}
        {story.status === 'review' ? (
          <Banner icon="alert">{t.story.inReview}</Banner>
        ) : story.visibility === 'private' ? (
          <Banner icon="lock">{t.story.onlyYou}</Banner>
        ) : null}

        <StoryActions story={story} mine={mine} />
        <TellerLine
          teller={story.teller}
          trailing={
            story.thanksCount > 0 ? (
              <Text variant="small" color="textSoft">
                {t.story.thanksCount(story.thanksCount)}
              </Text>
            ) : null
          }
        />

        {story.segments ? (
          <View style={styles.text}>
            <Button
              kind="secondary"
              icon="text"
              title={textOpen ? t.story.hideText : t.story.readText}
              aria-expanded={textOpen}
              onPress={() => setTextOpen(!textOpen)}
            />
            {textOpen
              ? story.segments.map((s) => (
                  <Text key={s.s} variant="reading" content ownDirection>
                    {s.t}
                  </Text>
                ))
              : null}
          </View>
        ) : (
          <Text variant="small" color="textFaint">
            {t.story.noText}
          </Text>
        )}
      </View>

      {related.length ? (
        <View style={styles.related}>
          <Text variant="heading" accessibilityRole="header">
            {t.story.sameTheme}
          </Text>
          {related.slice(0, 4).map((s, i) => (
            <StoryRow key={s.id} story={s} queue={related.slice(i + 1)} />
          ))}
        </View>
      ) : null}

      <StoryMenu story={story} mine={mine} sheet={menu} />
    </Screen>
  );
}

type MenuStep = 'menu' | 'report' | 'block' | 'delete';

/** Tout ce qu'on peut faire d'autre avec une histoire. Une seule feuille : elle change de contenu, elle ne se rouvre pas. */
function StoryMenu({ story, mine, sheet }: { story: Story; mine: boolean; sheet: SheetSteps<MenuStep> }) {
  const { t } = useI18n();
  const onScreen = useOnScreen();
  const leave = () => {
    sheet.close();
    if (usePlayer.getState().story?.id === story.id) player.close();
    if (onScreen()) goBack();
  };
  const remove = useRemoveStory(() => {
    toast(t.story.deleted, 'trash');
    leave();
  });
  const ask = (step: 'report' | 'block') => {
    if (!isMember()) sheet.close();
    withAccount(step, () => sheet.open(step));
  };
  const titles: Record<MenuStep, string> = {
    menu: story.title,
    report: t.safety.reportTitle,
    block: t.safety.blockTitle(story.teller.name),
    delete: t.story.deleteTitle,
  };
  return (
    <Sheet visible={sheet.visible} title={titles[sheet.step]} content={sheet.step === 'menu'} onClose={sheet.close}>
      {sheet.step === 'report' ? (
        <ReportForm storyId={story.id} onSent={leave} />
      ) : sheet.step === 'block' ? (
        <BlockForm person={story.teller} onClose={sheet.close} />
      ) : sheet.step === 'delete' ? (
        <ConfirmBody
          text={t.story.deleteText}
          action={t.story.deleteConfirm}
          loading={remove.isPending}
          onClose={sheet.close}
          onConfirm={() => remove.mutate(story.id)}
        />
      ) : mine ? (
        <View>
          <Row
            icon="edit"
            title={t.story.editTitle}
            onPress={() => {
              sheet.close();
              router.navigate({ pathname: '/story/edit/[id]', params: { id: story.id } });
            }}
          />
          <Row icon="trash" color="danger" title={t.story.deleteConfirm} onPress={() => sheet.open('delete')} />
        </View>
      ) : (
        <View>
          <Row icon="flag" title={t.safety.reportStory} onPress={() => ask('report')} />
          <Row icon="block" title={t.safety.block} onPress={() => ask('block')} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.lg },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs },
  listen: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { gap: space.md },
  related: { paddingHorizontal: space.xl, paddingTop: space.xxxl, gap: space.xs },
});
