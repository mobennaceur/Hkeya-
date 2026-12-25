import { router } from 'expo-router';
import { View } from 'react-native';

import {
  Button,
  EmptyState,
  ErrorState,
  Header,
  ListSkeleton,
  Screen,
  Text,
  Touchable,
} from '@/design-system/components';
import { Mark } from '@/design-system/brand/Logo';
import { BlankDoor, Door } from '@/design-system/door/Door';
import { makeStyles } from '@/design-system/theme';
import { Tile } from '@/design-system/tile/Tile';
import { space } from '@/design-system/tokens';
import { useSession } from '@/features/auth/session';
import { useInbox, useMarkRead } from '@/features/inbox/queries';
import { useAgo, useI18n } from '@/i18n';
import type { InboxItem } from '@/lib/domain';

export default function Notifications() {
  const { t } = useI18n();
  const status = useSession((s) => s.status);
  const inbox = useInbox();
  const markRead = useMarkRead();
  const unread = inbox.data?.some((i) => !i.readAt);
  return (
    <Screen header={<Header title={t.inbox.title} />}>
      {status === 'guest' ? (
        <EmptyState title={t.inbox.emptyTitle} text={t.inbox.guestText} picture={<BlankDoor size={128} />}>
          <Button title={t.auth.signIn} onPress={() => router.navigate('/auth/sign-in')} />
        </EmptyState>
      ) : inbox.data?.length ? (
        <>
          {unread ? (
            <Button
              compact
              kind="quiet"
              flush="start"
              icon="check"
              title={t.inbox.markAll}
              loading={markRead.isPending && markRead.variables === undefined}
              onPress={() => markRead.mutate(undefined)}
            />
          ) : null}
          {inbox.data.map((item) => (
            <Notice key={item.id} item={item} onOpen={() => !item.readAt && markRead.mutate(item.id)} />
          ))}
        </>
      ) : inbox.isError ? (
        <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />
      ) : inbox.isPending ? (
        <ListSkeleton rows={5} />
      ) : (
        <EmptyState title={t.inbox.emptyTitle} text={t.inbox.emptyText} picture={<BlankDoor size={128} />}>
          <Button title={t.wall.emptyAction} onPress={() => router.navigate('/explore')} />
        </EmptyState>
      )}
    </Screen>
  );
}

function Notice({ item, onOpen }: { item: InboxItem; onOpen: () => void }) {
  const { t, join } = useI18n();
  const received = useAgo(item.createdAt);
  const styles = useStyles();
  const name = item.actor?.name ?? '';
  const title = item.story?.title ?? '';
  const text = {
    welcome: t.inbox.welcome,
    new_story: t.inbox.newStory(name, title),
    thanks: t.inbox.thanks(name, title),
    follow: t.inbox.follow(name),
    review: t.inbox.review(title),
  }[item.kind];
  const when = join(item.isSample && t.inbox.sample, received);
  const open = item.story
    ? () => router.navigate({ pathname: '/story/[id]', params: { id: item.story!.id } })
    : item.actor
      ? () => router.navigate({ pathname: '/teller/[id]', params: { id: item.actor!.id } })
      : () => router.navigate('/profile');
  return (
    <Touchable
      accessibilityRole="link"
      label={join(text, !item.readAt && t.inbox.unreadItem, when)}
      onPress={() => (onOpen(), open())}
      style={styles.row}
    >
      {item.actor ? (
        <Door seed={item.actor.doorSeed} size={46} />
      ) : (
        <View style={styles.mark}>
          <Mark size={36} />
        </View>
      )}
      <View style={styles.words}>
        <Text variant={item.readAt ? 'body' : 'label'}>{text}</Text>
        <Text variant="small" color="textFaint">
          {when}
        </Text>
      </View>
      {item.story ? <Tile motif={item.story.theme} seed={item.story.tileSeed} size={46} /> : null}
      {item.readAt ? null : <View style={styles.dot} />}
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  words: { flex: 1, gap: space.xxs },
  mark: { width: 46, alignItems: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: c.warm },
}));
