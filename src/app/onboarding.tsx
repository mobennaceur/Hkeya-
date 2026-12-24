import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Options, Text, Touchable } from '@/design-system/components';
import { Wordmark } from '@/design-system/brand/Logo';
import { Door } from '@/design-system/door/Door';
import { fadeIn, useReducedMotion } from '@/design-system/motion';
import { makeStyles } from '@/design-system/theme';
import { PaintingTile, Tile } from '@/design-system/tile/Tile';
import type { MotifName } from '@/design-system/tile/motifs.ts';
import { GROUT, MAX_WIDTH, motion, space } from '@/design-system/tokens';
import { InstallButton } from '@/features/install/components/InstallCard';
import { useInstall } from '@/features/install/install';
import { usePreferences } from '@/features/preferences/store';
import { useThird } from '@/features/stories/components/TileBand';
import { LOCALE_CODES, LOCALES, useI18n } from '@/i18n';
import { haptics } from '@/lib/haptics';

const STEPS = 3;
/** Nombre d'appuis pour peindre le carreau d'accueil. */
const STROKES = 5;
/** Marque, trois langues et bouton : ce qui doit tenir sous les carreaux. */
const CHOICE_HEIGHT = 384;
/** Dans un navigateur, une ligne de plus propose d'installer l'application. */
const INSTALL_HEIGHT = 52;

/** Mur d'ouverture : neuf motifs, neuf envies de raconter. */
const WALL: readonly (readonly [MotifName, number])[] = [
  ['bhar', 0], ['houma', 1], ['dhikra', 0], ['khrafa', 2], ['ousoura', 1], ['koujina', 1], ['dohk', 0], ['ghorba', 0], ['koura', 0],
]; // prettier-ignore

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const finish = (then?: '/record') => {
    usePreferences.getState().set({ onboarded: true });
    router.replace('/');
    if (then) router.navigate(then);
  };
  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));
  if (step === 0) return <ChooseLanguage onNext={next} />;
  if (step === 1) return <PaintOne onNext={next} onBack={back} />;
  return <YourVoice onBack={back} onListen={() => finish()} onTell={() => finish('/record')} />;
}

function ChooseLanguage({ onNext }: { onNext: () => void }) {
  const { t, locale } = useI18n();
  const styles = useStyles();
  const third = useThird();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const set = usePreferences((s) => s.set);
  const needed = CHOICE_HEIGHT + (useInstall() ? INSTALL_HEIGHT : 0);
  // Une à trois rangées selon la hauteur, sans jamais repousser le choix de langue hors de l'écran.
  const rows = [3, 2].find((n) => height - insets.top - n * third > needed) ?? 1;
  return (
    <Frame
      step={0}
      bleed
      footer={
        <View style={styles.choices}>
          <Button wide title={t.actions.continue} onPress={onNext} />
          <InstallButton />
        </View>
      }
    >
      <View style={[styles.wall, { paddingTop: insets.top }]} aria-hidden>
        {WALL.slice(0, rows * 3).map(([motif, seed], i) => (
          <Animated.View
            key={motif}
            entering={reduced ? undefined : FadeIn.delay(i * 60).duration(motion.calm)}
            style={{ width: third }}
          >
            <Tile motif={motif} seed={seed} size="100%" rounded={0} />
          </Animated.View>
        ))}
      </View>
      <View style={styles.welcome}>
        <View style={styles.brand}>
          <Wordmark height={38} />
          <Text color="textSoft">{t.brand.tagline}</Text>
        </View>
        <Options
          label={t.onboarding.languageTitle}
          selected={locale}
          onSelect={(code) => set({ locale: code })}
          options={LOCALE_CODES.map((code) => ({ value: code, title: LOCALES[code].label }))}
        />
      </View>
    </Frame>
  );
}

function PaintOne({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const { t } = useI18n();
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const [strokes, setStrokes] = useState(0);
  const done = strokes >= STROKES;
  const size = Math.min(width * 0.72, height * 0.4, 340);
  return (
    <Frame
      step={1}
      onBack={onBack}
      footer={
        <Button
          wide
          kind={done ? 'primary' : 'secondary'}
          title={done ? t.actions.continue : t.actions.skip}
          onPress={onNext}
        />
      }
    >
      <View style={styles.middle}>
        <Text variant="hero" align="center" accessibilityRole="header">
          {t.onboarding.tileTitle}
        </Text>
        <Touchable
          label={t.onboarding.tileHint}
          disabled={false}
          onPress={() => {
            if (done) return;
            if (strokes + 1 === STROKES) haptics.success();
            else haptics.press();
            setStrokes(strokes + 1);
          }}
        >
          <PaintingTile motif="khrafa" seed={0} size={size} progress={strokes / STROKES} rounded={8} />
        </Touchable>
        <Animated.View key={String(done)} entering={fadeIn} style={styles.caption}>
          <Text align="center" color="textSoft" accessibilityLiveRegion="polite">
            {done ? t.onboarding.tileDone : t.onboarding.tileHint}
          </Text>
        </Animated.View>
      </View>
    </Frame>
  );
}

function YourVoice({ onBack, onListen, onTell }: { onBack: () => void; onListen: () => void; onTell: () => void }) {
  const { t } = useI18n();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const door = Math.min(width, MAX_WIDTH) / 3.1;
  return (
    <Frame
      step={2}
      readOnly
      onBack={onBack}
      footer={
        <View style={styles.choices}>
          <Button wide title={t.onboarding.start} onPress={onListen} />
          <Button wide kind="quiet" icon="mic" title={t.onboarding.tell} onPress={onTell} />
        </View>
      }
    >
      <View style={styles.middle}>
        <View style={styles.street} aria-hidden>
          {[33, 2, 11].map((seed) => (
            <Door key={seed} seed={seed} size={door} />
          ))}
        </View>
        <Text variant="hero" align="center" accessibilityRole="header">
          {t.onboarding.voiceTitle}
        </Text>
        <Text align="center" color="textSoft" style={styles.caption}>
          {t.onboarding.voiceText}
        </Text>
      </View>
    </Frame>
  );
}

interface FrameProps {
  step: number;
  footer: ReactNode;
  children: ReactNode;
  onBack?: () => void;
  bleed?: boolean;
  /** Contenu sans rien d'activable : au clavier, on doit pouvoir faire défiler la zone elle-même. */
  readOnly?: boolean;
}

function Frame({ step, footer, children, onBack, bleed, readOnly }: FrameProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  return (
    <View style={styles.screen}>
      {onBack ? (
        <View style={{ paddingTop: insets.top }}>
          <IconButton icon="back" label={t.actions.back} onPress={onBack} />
        </View>
      ) : null}
      <ScrollView
        contentContainerStyle={styles.scroll}
        alwaysBounceVertical={false}
        {...(readOnly && Platform.OS === 'web' ? ({ tabIndex: 0 } as object) : null)}
      >
        <View style={[styles.column, !bleed && styles.gutter]}>{children}</View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.dots} accessible role="img" accessibilityLabel={t.onboarding.step(step + 1, STEPS)}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={[styles.dot, i <= step && styles.dotOn]} />
          ))}
        </View>
        {footer}
      </View>
    </View>
  );
}

const DOT = 10;

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  scroll: { flexGrow: 1 },
  column: { flexGrow: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  gutter: { paddingHorizontal: space.xxl },
  wall: { flexDirection: 'row', flexWrap: 'wrap', gap: GROUT, backgroundColor: c.background },
  welcome: { paddingHorizontal: space.xxl, paddingTop: space.xxl, gap: space.md },
  brand: { gap: space.sm, alignItems: 'flex-start' },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxl, paddingVertical: space.lg },
  caption: { maxWidth: 340, minHeight: 56 },
  street: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    alignSelf: 'stretch',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: c.text,
  },
  footer: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: space.xxl,
    paddingTop: space.md,
    gap: space.lg,
  },
  choices: { gap: space.xs },
  dots: { flexDirection: 'row', gap: GROUT, alignSelf: 'center' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: 2,
    backgroundColor: c.biscuit,
    borderWidth: 1,
    borderColor: c.biscuitLine,
  },
  dotOn: { backgroundColor: c.accent, borderColor: c.accent },
}));
