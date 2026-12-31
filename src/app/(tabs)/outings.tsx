import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, CardSkeleton, EmptyState, ErrorState, IconButton, Screen, Text } from '@/design-system/components';
import { makeStyles } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { OutingCard } from '@/features/outings/components/OutingCard';
import { useOutings } from '@/features/outings/queries';
import { placeById } from '@/features/places/catalogue';
import { Picture } from '@/features/places/components/Picture';
import { useI18n } from '@/i18n';
import { today } from '@/lib/days';
import { useClock } from '@/lib/useClock';

export default function OutingsScreen() {
  const styles = useStyles();
  const { t } = useI18n();
  const now = useClock(today);
  const { data, isPending, error, refetch } = useOutings();
  const upcoming = data?.filter((outing) => outing.day >= now) ?? [];
  const past = data?.filter((outing) => outing.day < now).reverse() ?? [];
  const create = () => router.push('/outing/new');
  const propose = () => router.push({ pathname: '/outing/new', params: { idea: '1' } });
  const empty = !!data && !data.length;

  return (
    <Screen>
      <View style={styles.head}>
        <Text variant="display" accessibilityRole="header" style={styles.fill}>
          {t.outings.title}
        </Text>
        {empty || !data ? null : <IconButton filled icon="plus" label={t.outings.create} onPress={create} />}
      </View>
      {isPending ? (
        <CardSkeleton count={2} height={240} />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : empty ? (
        <EmptyState
          title={t.outings.emptyTitle}
          text={t.outings.emptyText}
          picture={<Picture band place={placeById('tozeur')!} style={styles.picture} />}
        >
          <Button title={t.outings.create} onPress={create} />
          <Button kind="quiet" title={t.home.surprise} onPress={propose} />
        </EmptyState>
      ) : (
        <View style={styles.stack}>
          {upcoming.length ? (
            <View style={styles.list}>
              {upcoming.map((outing) => (
                <OutingCard key={outing.id} outing={outing} />
              ))}
            </View>
          ) : (
            <View style={styles.soft}>
              <Text variant="item">{t.outings.emptyTitle}</Text>
              <Button title={t.outings.create} onPress={create} />
            </View>
          )}
          {past.length ? (
            <View style={styles.list}>
              <Text variant="heading" accessibilityRole="header">
                {t.outings.past}
              </Text>
              {past.map((outing) => (
                <OutingCard key={outing.id} past outing={outing} />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 72, paddingTop: space.sm },
  stack: { gap: space.xxxl, paddingTop: space.sm },
  list: { gap: space.lg },
  picture: { width: '100%', height: 200, borderRadius: radius.card },
  soft: {
    gap: space.md,
    padding: space.xl,
    borderRadius: radius.card,
    backgroundColor: c.surface,
    alignItems: 'flex-start',
  },
}));
