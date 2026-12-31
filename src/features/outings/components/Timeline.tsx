import { type ReactNode } from 'react';
import { View } from 'react-native';

import { Text, Touchable } from '@/design-system/components';
import { Icon } from '@/design-system/icons/Icon';
import { makeStyles, useColors } from '@/design-system/theme';
import { radius, space } from '@/design-system/tokens';
import { Picture } from '@/features/places/components/Picture';
import { useI18n } from '@/i18n';
import type { Outing, Stop } from '@/lib/domain';

import type { Plan } from '../plan';

interface TimelineProps {
  from: Outing['from'];
  plan: Plan;
  /** Ouvre les réglages d'une étape. Sans elle, le déroulé se lit seulement. */
  onStop?: (stop: Stop) => void;
}

/** La journée de haut en bas : l'heure à gauche, un fil qui relie, la route entre deux étapes. */
export function Timeline({ from, plan, onStop }: TimelineProps) {
  const styles = useStyles();
  const colors = useColors();
  const { t, of, region, clock, duration, join } = useI18n();
  const drive = (minutes: number, km: number) => (minutes ? t.outing.drive(duration(minutes), km) : null);
  return (
    <View>
      <Step time={clock(plan.leaves)} mark={<Icon name="car" size={18} color={colors.onPrimary} />} strong>
        <Text variant="label" color="title">
          {t.outing.leave(region(from))}
        </Text>
      </Step>
      {plan.stops.map(({ stop, place, drive: minutes, km, arrives, leaves }) => {
        const name = place ? of(place).name : stop.label;
        const stay = join(t.facts.stay(duration(stop.minutes)), t.outing.until(clock(leaves)));
        const body = (
          <>
            {place ? <Picture small place={place} style={styles.thumb} /> : null}
            <View style={styles.words}>
              <Text variant={place ? 'item' : 'label'} color="title" content={!place} numberOfLines={2}>
                {name}
              </Text>
              <Text variant="small" color="textSoft">
                {place ? stay : duration(stop.minutes)}
              </Text>
            </View>
          </>
        );
        return (
          <View key={stop.id}>
            {drive(minutes, km) ? <Drive>{drive(minutes, km)!}</Drive> : null}
            <Step
              time={clock(arrives)}
              mark={
                <Icon
                  name={place ? place.kinds[0]! : 'cup'}
                  size={18}
                  color={place ? colors.onPrimary : colors.title}
                />
              }
              strong={!!place}
            >
              {onStop ? (
                <Touchable
                  label={join(t.outing.editStop(name), clock(arrives), stay)}
                  aria-haspopup="dialog"
                  onPress={() => onStop(stop)}
                  style={[styles.stop, styles.stopButton]}
                >
                  {body}
                  <Icon name="edit" size={18} color={colors.textFaint} />
                </Touchable>
              ) : (
                <View style={styles.stop}>{body}</View>
              )}
            </Step>
          </View>
        );
      })}
      {plan.backDrive ? <Drive>{drive(plan.backDrive, plan.backKm)!}</Drive> : null}
      <Step time={clock(plan.returns)} mark={<Icon name="discover" size={18} color={colors.onPrimary} />} strong last>
        <Text variant="label" color="title">
          {t.outing.home(region(from))}
        </Text>
      </Step>
    </View>
  );
}

interface StepProps {
  time: string;
  mark: ReactNode;
  strong?: boolean;
  last?: boolean;
  children: ReactNode;
}

function Step({ time, mark, strong, last, children }: StepProps) {
  const styles = useStyles();
  return (
    <View style={styles.step}>
      <Text variant="smallStrong" color="title" style={styles.time} maxScale={1.15}>
        {time}
      </Text>
      <View style={styles.rail}>
        <View style={[styles.line, last && styles.lineEnd]} />
        <View style={[styles.mark, strong ? styles.markStrong : styles.markSoft]}>{mark}</View>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

function Drive({ children }: { children: string }) {
  const styles = useStyles();
  return (
    <View style={styles.step}>
      <View style={styles.time} />
      <View style={styles.rail}>
        <View style={styles.line} />
      </View>
      <Text variant="small" color="textFaint" style={styles.drive}>
        {children}
      </Text>
    </View>
  );
}

const MARK = 34;

const useStyles = makeStyles((c) => ({
  step: { flexDirection: 'row', gap: space.sm, minHeight: MARK },
  time: { width: 62, paddingTop: 7 },
  rail: { width: MARK, alignItems: 'center' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: c.line },
  lineEnd: { bottom: undefined, height: MARK / 2 },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: 'center', justifyContent: 'center' },
  markStrong: { backgroundColor: c.primary },
  markSoft: { backgroundColor: c.sandButton },
  body: { flex: 1, minHeight: MARK, justifyContent: 'center', paddingStart: space.xs, paddingBottom: space.sm },
  drive: { flex: 1, paddingTop: space.xs, paddingBottom: space.md, paddingStart: space.xs },
  stop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stopButton: {
    backgroundColor: c.surface,
    borderRadius: 18,
    padding: space.sm,
    paddingEnd: space.md,
    minHeight: 52,
  },
  thumb: { width: 58, height: 64, borderRadius: radius.small + 2 },
  words: { flex: 1, paddingStart: space.xxs },
}));
