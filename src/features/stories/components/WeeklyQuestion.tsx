import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/design-system/components';
import { Door } from '@/design-system/door/Door';
import { makeStyles } from '@/design-system/theme';
import { space } from '@/design-system/tokens';
import { useI18n } from '@/i18n';
import { useClock } from '@/lib/useClock';

import { questionAt, weekOf } from '../question';

/** Une question par semaine : c'est ce qui donne envie de parler à quelqu'un qui pense n'avoir rien à raconter. */
export function WeeklyQuestion() {
  const styles = useStyles();
  const { t } = useI18n();
  const week = useClock(weekOf);
  return (
    <View style={styles.band}>
      <View style={styles.door} pointerEvents="none">
        <Door seed={2} size={168} />
      </View>
      <View style={styles.words}>
        <Text variant="label" color="warmText">
          {t.home.questionTitle}
        </Text>
        <Text variant="title" accessibilityRole="header" style={frame.question}>
          {questionAt(t, week)}
        </Text>
        <Button
          kind="warm"
          icon="mic"
          title={t.home.answer}
          onPress={() => router.navigate({ pathname: '/record', params: { q: week } })}
        />
      </View>
    </View>
  );
}

const frame = StyleSheet.create({ question: { maxWidth: '82%', paddingBottom: space.sm } });

const useStyles = makeStyles((c) => ({
  band: {
    backgroundColor: c.surfaceSoft,
    overflow: 'hidden',
    paddingVertical: space.xxxl,
    paddingHorizontal: space.xl,
    minHeight: 240,
    justifyContent: 'center',
  },
  words: { gap: space.sm },
  door: { position: 'absolute', end: -58, bottom: -8 },
}));
