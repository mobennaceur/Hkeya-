import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Image, type ImageStyle, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/design-system/brand/Logo';
import { Button, Header, Screen, Text, Touchable } from '@/design-system/components';
import { palette } from '@/design-system/palette';
import { makeStyles, ThemeProvider } from '@/design-system/theme';
import { light, MAX_WIDTH, space } from '@/design-system/tokens';
import { InstallButton } from '@/features/install/components/InstallCard';
import { StartPicker } from '@/features/places/components/StartPicker';
import { TasteGrid } from '@/features/preferences/components/TasteGrid';
import { usePreferences } from '@/features/preferences/store';
import { LOCALE_CODES, LOCALES, useI18n } from '@/i18n';

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const finish = () => {
    usePreferences.getState().set({ onboarded: true });
    router.replace('/');
  };
  if (step === 0)
    return (
      // L'image d'ouverture est claire : ses textes le restent aussi, même la nuit.
      <ThemeProvider colors={light}>
        <Opening
          onStart={() => setStep(1)}
          onSignIn={() => {
            finish();
            router.navigate('/auth/sign-in');
          }}
        />
      </ThemeProvider>
    );
  if (step === 1) return <Start onBack={() => setStep(0)} onNext={() => setStep(2)} />;
  return <Tastes onBack={() => setStep(1)} onDone={finish} />;
}

/** Taille de l'image d'ouverture. `arch` : le haut de la porte. */
const PICTURE = { width: 780, height: 1688, arch: 617 };

/** L'image couvre l'écran, et la porte reste sous le texte : elle descend sur un écran court, elle grandit si le texte est très grand. */
function placePicture(screen: { width: number; height: number }, textEnd: number, isRTL: boolean): ImageStyle {
  const scale = Math.max(
    screen.width / PICTURE.width,
    screen.height / PICTURE.height,
    (textEnd + space.sm) / PICTURE.arch,
  );
  const height = PICTURE.height * scale;
  const middle = (screen.height - height) / 2;
  const top = Math.min(0, Math.max(middle, textEnd + space.sm - PICTURE.arch * scale));
  // La porte est à gauche de l'image, dans toutes les langues : s'il faut couper, c'est à droite.
  return { position: 'absolute', [isRTL ? 'end' : 'start']: 0, top, width: PICTURE.width * scale, height };
}

/** Première image : une porte, une question, un bouton. */
function Opening({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t, locale, isRTL } = useI18n();
  const set = usePreferences((s) => s.set);
  const [screen, setScreen] = useState<{ width: number; height: number }>();
  const [textEnd, setTextEnd] = useState<number>();
  return (
    <View style={styles.opening} onLayout={({ nativeEvent }) => setScreen(nativeEvent.layout)}>
      <Image
        source={require('@/assets/opening.webp')}
        resizeMode="cover"
        aria-hidden
        accessible={false}
        style={
          screen && textEnd !== undefined
            ? placePicture(screen, textEnd, isRTL)
            : [StyleSheet.absoluteFill, styles.full]
        }
      />
      <View
        style={[styles.openingColumn, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={styles.brandRow}>
          <Wordmark height={26} />
          <View role="radiogroup" aria-label={t.onboarding.language} style={styles.languages}>
            {LOCALE_CODES.map((code) => (
              <Touchable
                key={code}
                accessibilityRole="radio"
                aria-checked={locale === code}
                label={LOCALES[code].label}
                feedback="select"
                onPress={() => set({ locale: code })}
                style={styles.language}
              >
                <Text variant="label" color="title" maxScale={1.15} maxFontSizeMultiplier={1.2}>
                  {LOCALES[code].label}
                </Text>
                <View style={[styles.under, locale === code && styles.underOn]} />
              </Touchable>
            ))}
          </View>
        </View>
        <View style={styles.question} onLayout={({ nativeEvent: { layout } }) => setTextEnd(layout.y + layout.height)}>
          <Text variant="hero" accessibilityRole="header" maxFontSizeMultiplier={1.2}>
            {t.onboarding.title}
          </Text>
          <Text variant="body" color="title" style={styles.promise}>
            {t.onboarding.text}
          </Text>
        </View>
        <View style={styles.fill} />
        <View style={styles.actions}>
          <Button wide title={t.onboarding.start} onPress={onStart} />
          <Button wide kind="glass" title={t.onboarding.haveAccount} onPress={onSignIn} />
          <InstallButton />
        </View>
      </View>
    </View>
  );
}

interface StepProps {
  step: number;
  title: string;
  text: string;
  onBack: () => void;
  onSkip: () => void;
  footer: ReactNode;
  children: ReactNode;
}

function Step({ step, title, text, onBack, onSkip, footer, children }: StepProps) {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <Screen
      header={
        <Header onBack={onBack} actions={<Button compact kind="quiet" title={t.actions.skip} onPress={onSkip} />} />
      }
      footer={footer}
    >
      <View style={styles.step}>
        <Text variant="small" color="textFaint">
          {t.onboarding.step(step, 2)}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        <Text color="textSoft">{text}</Text>
      </View>
      {children}
    </Screen>
  );
}

function Start({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const { t } = useI18n();
  return (
    <Step
      step={1}
      title={t.onboarding.fromTitle}
      text={t.onboarding.fromText}
      onBack={onBack}
      onSkip={onNext}
      footer={<Button wide title={t.actions.continue} onPress={onNext} />}
    >
      <StartPicker label={t.onboarding.fromTitle} />
    </Step>
  );
}

function Tastes({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <Step
      step={2}
      title={t.onboarding.tasteTitle}
      text={t.onboarding.tasteText}
      onBack={onBack}
      onSkip={onDone}
      footer={<Button wide title={t.onboarding.done} onPress={onDone} />}
    >
      <TasteGrid />
    </Step>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  full: { width: '100%', height: '100%' },
  opening: { flex: 1, overflow: 'hidden', backgroundColor: palette.sandPale },
  openingColumn: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.xxl },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  languages: { flexDirection: 'row', gap: space.sm, marginEnd: -space.sm },
  language: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm },
  under: { height: 3, borderRadius: 2, marginTop: 1 },
  underOn: { backgroundColor: c.warm },
  question: { paddingTop: space.xxl, gap: space.md },
  promise: { maxWidth: 312 },
  actions: { gap: space.sm + 2 },
  step: { gap: space.xs, paddingBottom: space.xl },
}));
