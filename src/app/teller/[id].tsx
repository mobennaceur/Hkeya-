import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, EmptyState, ErrorState, Header, IconButton, ListSkeleton, Row, Screen, Sheet, type SheetSteps, Skeleton, toast, useSheetSteps } from '@/design-system/components'; // prettier-ignore
import { Tile } from '@/design-system/tile/Tile';
import { space } from '@/design-system/tokens';
import { withAccount } from '@/features/auth/gate';
import { isMember, useSession } from '@/features/auth/session';
import { ProfileHead } from '@/features/people/components/ProfileHead';
import { useFollowingIds, useSetFollowing, useTeller } from '@/features/people/queries';
import { MiniPlayer } from '@/features/player/components/MiniPlayer';
import { BlockForm } from '@/features/safety/components/BlockForm';
import { ReportForm } from '@/features/safety/components/ReportForm';
import { StoryRow } from '@/features/stories/components/StoryRow';
import { useStories } from '@/features/stories/queries';
import { useI18n } from '@/i18n';
import type { Teller } from '@/lib/domain';
import { isAppError } from '@/services/errors';

export default function TellerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useTeller(id);
  // Compte supprimé depuis la dernière visite : on n'affiche pas la copie gardée en mémoire.
  const teller = { ...query, data: isAppError(query.error, 'notFound') ? undefined : query.data };
  const stories = useStories({ tellerId: id });
  const { t } = useI18n();
  const menu = useSheetSteps<MenuStep>('menu');
  const mine = useSession((s) => s.session?.userId === id);
  return (
    <Screen
      dock={<MiniPlayer />}
      header={
        <Header
          actions={
            mine || !teller.data ? null : <IconButton icon="more" label={t.actions.more} onPress={() => menu.open()} />
          }
        />
      }
    >
      {teller.data ? (
        <ProfileHead teller={teller.data}>
          {teller.data.isSample ? <Banner>{t.profile.sampleTeller}</Banner> : null}
          {mine ? null : <FollowButton teller={teller.data} />}
        </ProfileHead>
      ) : teller.isError ? (
        <ErrorState error={teller.error} onRetry={() => void teller.refetch()} />
      ) : (
        <Skeleton width="100%" height={148} />
      )}
      {teller.isError ? null : (
        <View style={styles.list}>
          {stories.stories.map((s, i) => (
            <StoryRow key={s.id} story={s} queue={stories.stories.slice(i + 1)} />
          ))}
          {stories.isPending ? (
            <ListSkeleton rows={3} />
          ) : stories.isError && !stories.stories.length ? (
            <ErrorState error={stories.error} onRetry={() => void stories.refetch()} />
          ) : stories.stories.length === 0 ? (
            <EmptyState
              title={t.explore.noResultTitle}
              text={t.profile.empty}
              picture={<Tile motif="houma" seed={1} size={104} progress={0} />}
            />
          ) : stories.hasNextPage ? (
            <Button
              kind="quiet"
              flush="start"
              title={t.actions.seeMore}
              loading={stories.isFetchingNextPage}
              onPress={() => void stories.fetchNextPage()}
            />
          ) : null}
        </View>
      )}
      {teller.data ? <TellerMenu teller={teller.data} sheet={menu} /> : null}
    </Screen>
  );
}

function FollowButton({ teller }: { teller: Teller }) {
  const { t } = useI18n();
  const following = useFollowingIds().includes(teller.id);
  const follow = useSetFollowing();
  return (
    <Button
      kind={following ? 'secondary' : 'primary'}
      icon={following ? 'check' : 'plus'}
      title={following ? t.profile.following : t.profile.follow}
      feedback="press"
      onPress={() =>
        withAccount('follow', () =>
          follow.mutate(
            { id: teller.id, on: !following },
            {
              onSuccess: () =>
                toast(following ? t.profile.unfollowed(teller.name) : t.profile.followed(teller.name), 'check'),
            },
          ),
        )
      }
    />
  );
}

type MenuStep = 'menu' | 'report' | 'block';

function TellerMenu({ teller, sheet }: { teller: Teller; sheet: SheetSteps<MenuStep> }) {
  const { t } = useI18n();
  const ask = (step: 'report' | 'block') => {
    if (!isMember()) sheet.close();
    withAccount(step, () => sheet.open(step));
  };
  const titles: Record<MenuStep, string> = {
    menu: teller.name,
    report: t.safety.reportTitle,
    block: t.safety.blockTitle(teller.name),
  };
  return (
    <Sheet visible={sheet.visible} title={titles[sheet.step]} content={sheet.step === 'menu'} onClose={sheet.close}>
      {sheet.step === 'report' ? (
        <ReportForm tellerId={teller.id} onSent={sheet.close} />
      ) : sheet.step === 'block' ? (
        <BlockForm person={teller} onClose={sheet.close} />
      ) : (
        <View>
          <Row icon="flag" title={t.safety.reportTeller} onPress={() => ask('report')} />
          <Row icon="block" title={t.safety.block} onPress={() => ask('block')} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({ list: { paddingTop: space.xl } });
