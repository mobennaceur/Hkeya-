import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { Button, EmptyState, Header, ListSkeleton, Screen, Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { type Notice, useNotices } from '@/features/inbox/notices';
import { firstPlace, openOuting, titleOf } from '@/features/outings/components/OutingCard';
import { Picture } from '@/features/places/components/Picture';
import { usePreferences } from '@/features/preferences/store';
import { useI18n } from '@/i18n';
import { today } from '@/lib/days';
import { useClock } from '@/lib/useClock';

export default function NoticesScreen() {
  const styles = useStyles();
  const { t } = useI18n();
  const { notices, isPending } = useNotices();
  const seen = usePreferences((s) => s.seen);
  const markSeen = usePreferences((s) => s.markSeen);
  const ids = notices.map((notice) => notice.id).join(' ');

  // Lus en repartant, pas en arrivant : le point qui signale du nouveau reste le temps de la visite.
  useFocusEffect(useCallback(() => () => markSeen(ids.split(' ').filter(Boolean)), [ids, markSeen]));

  return (
    <Screen header={<Header title={t.notices.title} />}>
      {isPending ? (
        <ListSkeleton rows={3} />
      ) : notices.length ? (
        <View style={styles.list}>
          {notices.map((notice) => (
            <NoticeRow key={notice.id} notice={notice} fresh={!seen.includes(notice.id)} />
          ))}
        </View>
      ) : (
        <EmptyState title={t.notices.emptyTitle} text={t.notices.emptyText}>
          <Button title={t.outings.create} onPress={() => router.push('/outing/new')} />
        </EmptyState>
      )}
    </Screen>
  );
}

function NoticeRow({ notice, fresh }: { notice: Notice; fresh: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const i18n = useI18n();
  const { t, join, clock, nearDate } = i18n;
  const now = useClock(today);
  const name = 'outing' in notice ? titleOf(notice.outing, i18n) : notice.suggestion.name;
  const say = (): { title: string; text: string } => {
    switch (notice.kind) {
      case 'eve':
      case 'today': {
        const left = notice.outing.pack.filter((item) => !item.done).length;
        const leave = t.notices.leaveAt(clock(notice.outing.startsAt));
        return {
          title: notice.kind === 'eve' ? t.notices.eveTitle(name) : t.notices.todayTitle(name),
          text: notice.outing.pack.length ? `${leave} ${t.outing.packLeft(left)}.` : leave,
        };
      }
      case 'after':
        return { title: t.notices.afterTitle(name), text: t.notices.afterText };
      case 'accepted':
        return { title: t.notices.acceptedTitle(name), text: t.notices.acceptedText };
      case 'declined':
        return { title: t.notices.declinedTitle(name), text: t.notices.declinedText };
    }
  };
  const { title, text } = say();
  const place = 'outing' in notice ? firstPlace(notice.outing) : undefined;
  const when = nearDate(notice.day, now);
  return (
    <Touchable
      label={join(title, text, when)}
      onPress={() => ('outing' in notice ? openOuting(notice.outing.id) : router.navigate('/notebook'))}
      style={styles.row}
    >
      {place ? (
        <Picture small place={place} style={styles.image} />
      ) : (
        <View style={[styles.image, styles.glyph]}>
          <Icon name="map" size={26} color={colors.title} />
        </View>
      )}
      <View style={styles.words}>
        <Text variant="label" color="title">
          {title}
        </Text>
        <Text variant="small" color="textSoft">
          {text}
        </Text>
        <Text variant="small" color="textFaint">
          {when}
        </Text>
      </View>
      {fresh ? <View style={styles.dot} /> : null}
    </Touchable>
  );
}

const useStyles = makeStyles((c) => ({
  list: { gap: space.md, paddingTop: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.card,
    backgroundColor: c.surface,
  },
  image: { width: 62, height: 68, borderRadius: radius.field },
  glyph: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceSoft },
  words: { flex: 1, gap: 1 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.warm },
}));
