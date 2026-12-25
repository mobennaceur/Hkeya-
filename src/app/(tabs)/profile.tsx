import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
  Screen,
  Skeleton,
  Text,
} from '@/design-system/components';
import { BlankDoor } from '@/design-system/door/Door';
import { space } from '@/design-system/tokens';
import { useSession } from '@/features/auth/session';
import { ProfileHead } from '@/features/people/components/ProfileHead';
import { useMe } from '@/features/people/queries';
import { DraftList } from '@/features/record/components/DraftList';
import { StoryRow } from '@/features/stories/components/StoryRow';
import { useMyStories } from '@/features/stories/queries';
import { weekOf } from '@/features/stories/question';
import { useI18n } from '@/i18n';

export default function Profile() {
  const { t } = useI18n();
  const status = useSession((s) => s.status);
  const header = (
    <View style={styles.header}>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {t.profile.title}
      </Text>
      <IconButton icon="settings" label={t.settings.title} onPress={() => router.navigate('/settings')} />
    </View>
  );
  return (
    <Screen header={header}>
      {status === 'loading' ? <Skeleton width="100%" height={148} /> : status === 'guest' ? <Guest /> : <Member />}
      <DraftList />
      {status === 'member' ? <MyStories /> : null}
    </Screen>
  );
}

function Guest() {
  const { t } = useI18n();
  return (
    <EmptyState title={t.profile.guestTitle} text={t.profile.guestText} picture={<BlankDoor size={148} />}>
      <Button title={t.profile.signUp} onPress={() => router.navigate('/auth/sign-up')} />
      <Button kind="quiet" title={t.profile.signIn} onPress={() => router.navigate('/auth/sign-in')} />
    </EmptyState>
  );
}

function Member() {
  const { t } = useI18n();
  const me = useMe();
  if (me.data) {
    return (
      <ProfileHead teller={me.data}>
        <View style={styles.actions}>
          <Button
            kind="secondary"
            icon="edit"
            title={t.profile.edit}
            onPress={() => router.navigate('/settings/profile')}
          />
          <Button
            kind="quiet"
            flush="start"
            title={t.profile.followingTitle}
            onPress={() => router.navigate('/following')}
          />
        </View>
      </ProfileHead>
    );
  }
  return me.isError ? (
    <ErrorState error={me.error} onRetry={() => void me.refetch()} />
  ) : (
    <Skeleton width="100%" height={148} />
  );
}

function MyStories() {
  const { t } = useI18n();
  const mine = useMyStories(true);
  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header">
        {t.profile.myStories}
      </Text>
      {mine.data?.length ? (
        mine.data.map((s) => <StoryRow key={s.id} story={s} />)
      ) : mine.isPending ? (
        <ListSkeleton rows={2} />
      ) : mine.isError ? (
        <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />
      ) : (
        <EmptyState title={t.profile.noStoryTitle} text={t.profile.noStoryText}>
          <Button
            kind="warm"
            icon="mic"
            title={t.home.answer}
            onPress={() => router.navigate({ pathname: '/record', params: { q: weekOf() } })}
          />
        </EmptyState>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingStart: space.xl, paddingEnd: space.sm, minHeight: 60 },
  title: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm },
  section: { paddingTop: space.xxxl, gap: space.xs },
});
