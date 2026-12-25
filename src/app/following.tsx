import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, EmptyState, ErrorState, Header, ListSkeleton, Screen } from '@/design-system/components';
import { BlankDoor } from '@/design-system/door/Door';
import { space } from '@/design-system/tokens';
import { useIsMember } from '@/features/auth/session';
import { useFollowing } from '@/features/people/queries';
import { MiniPlayer } from '@/features/player/components/MiniPlayer';
import { TellerLine } from '@/features/stories/components/TellerLine';
import { useI18n } from '@/i18n';

/** Les portes qu'on suit : de quoi les retrouver, et cesser de les suivre depuis leur page. */
export default function Following() {
  const { t } = useI18n();
  const member = useIsMember();
  const people = useFollowing();
  return (
    <Screen header={<Header title={t.profile.followingTitle} />} dock={<MiniPlayer />}>
      {people.data?.length ? (
        <View style={styles.list}>
          {people.data.map((person) => (
            <TellerLine key={person.id} teller={person} />
          ))}
        </View>
      ) : people.isError ? (
        <ErrorState error={people.error} onRetry={() => void people.refetch()} />
      ) : member && people.isPending ? (
        <ListSkeleton rows={3} />
      ) : (
        <EmptyState
          title={t.profile.followingEmptyTitle}
          text={t.profile.followingEmptyText}
          picture={<BlankDoor size={120} />}
        >
          <Button title={t.wall.emptyAction} onPress={() => router.navigate('/explore')} />
        </EmptyState>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { gap: space.lg, paddingTop: space.sm } });
