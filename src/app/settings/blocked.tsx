import { StyleSheet, View } from 'react-native';

import { Button, EmptyState, ErrorState, Header, ListSkeleton, Screen, Text, toast } from '@/design-system/components';
import { BlankDoor, Door } from '@/design-system/door/Door';
import { space } from '@/design-system/tokens';
import { useBlocked, useSetBlocked } from '@/features/people/queries';
import { useI18n } from '@/i18n';

export default function Blocked() {
  const { t } = useI18n();
  const blocked = useBlocked();
  const unblock = useSetBlocked((id) => {
    const name = blocked.data?.find((person) => person.id === id)?.name;
    if (name) toast(t.settings.unblocked(name), 'check');
  });
  return (
    <Screen header={<Header title={t.settings.blocked} />}>
      {blocked.data?.length ? (
        blocked.data.map((person) => (
          <View key={person.id} style={styles.row}>
            <Door seed={person.doorSeed} size={48} />
            <Text variant="label" content style={styles.name}>
              {person.name}
            </Text>
            <Button
              compact
              kind="secondary"
              title={t.settings.unblock}
              loading={unblock.isPending && unblock.variables.id === person.id}
              onPress={() => unblock.mutate({ id: person.id, on: false })}
            />
          </View>
        ))
      ) : blocked.isError ? (
        <ErrorState error={blocked.error} onRetry={() => void blocked.refetch()} />
      ) : blocked.isPending && blocked.isFetching ? (
        <ListSkeleton rows={2} />
      ) : (
        <EmptyState
          title={t.settings.blockedEmptyTitle}
          text={t.settings.blockedEmptyText}
          picture={<BlankDoor size={120} />}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  name: { flex: 1 },
});
