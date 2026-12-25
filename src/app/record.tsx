import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useEffectEvent, useState } from 'react';
import { Linking, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner, Button, ConfirmBody, goBack, Header, Sheet, Spinner, Text, toast, useSheetSteps } from '@/design-system/components'; // prettier-ignore
import { makeStyles, useColors } from '@/design-system/theme';
import { MAX_WIDTH, space } from '@/design-system/tokens';
import { useSession } from '@/features/auth/session';
import { usePreferences } from '@/features/preferences/store';
import { VoiceDoor } from '@/features/record/components/VoiceDoor';
import { useDrafts } from '@/features/record/drafts';
import { type RecorderProblem, type Take, useVoiceRecorder } from '@/features/record/useVoiceRecorder';
import { questionAt, weekOf } from '@/features/stories/question';
import { useI18n } from '@/i18n';
import { type Lang, LIMITS, type RegionCode } from '@/lib/domain';
import { useOnScreen } from '@/lib/useOnScreen';

/** Le compte à rebours apparaît dans la dernière minute. */
const WARN_MS = 60_000;
/** En dessous, deux boutons côte à côte couperaient leur texte. */
const NARROW = 360;

export default function Record() {
  const { t, storyLang, clock, spoken } = useI18n();
  const styles = useStyles();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [asked, setAsked] = useState(q === undefined || Number.isNaN(Number(q)) ? null : Number(q));
  const sheet = useSheetSteps<'redo' | 'leave'>('leave');
  const onScreen = useOnScreen();
  /** La personne veut partir : l'écran se ferme dès que sa prise est rangée ou effacée. */
  const [leaving, setLeaving] = useState(false);
  /** Brouillon de la prise qui vient d'être rangée. */
  const [kept, setKept] = useState<string | null>(null);
  const addDraft = useDrafts((s) => s.add);
  const lastPublish = usePreferences((s) => s.lastPublish);
  const large = usePreferences((s) => s.textScale !== 'normal');
  const question = asked === null ? null : questionAt(t, asked);

  const onTake = useCallback(
    (take: Take, reason: RecorderProblem) => {
      const now = new Date().toISOString();
      const lang: Lang = lastPublish.lang ?? storyLang;
      addDraft({
        ...take,
        userId: useSession.getState().session?.userId ?? null,
        question,
        asked,
        createdAt: now,
        updatedAt: now,
        touched: false,
        form: {
          title: '',
          summary: '',
          lang,
          theme: null,
          region: (lastPublish.region as RegionCode | null | undefined) ?? null,
          place: '',
          visibility: 'public',
        },
      });
      if (reason === 'limitReached') toast(t.record.limitReached, 'check');
      setKept(take.id);
    },
    [addDraft, asked, lastPublish, question, storyLang, t],
  );

  const rec = useVoiceRecorder(onTake);
  const { phase, elapsedMs } = rec;
  const busy = phase === 'recording' || phase === 'paused';
  const saving = phase === 'saving';
  const left = LIMITS.maxRecordingMs - elapsedMs;
  const erase = (thenLeave: boolean) => {
    setLeaving(thenLeave);
    sheet.close();
    void rec.discard();
  };
  const start = () => {
    setLeaving(false);
    setKept(null);
    void rec.start();
  };
  /** Partir au milieu d'une prise : le micro se tait d'abord, la question vient ensuite. */
  const askToLeave = () => {
    // La prise se range déjà : une seconde de patience, et elle attendra dans les brouillons.
    if (saving) return setLeaving(true);
    rec.pause();
    // Moins de trois secondes : il n'y a encore rien à garder.
    if (elapsedMs < LIMITS.minRecordingMs) erase(true);
    else sheet.open('leave');
  };
  usePreventRemove(busy || saving, askToLeave);

  // La sortie se fait ici, une fois la prise à l'abri ou effacée et le verrou ci-dessus levé.
  const settled = useEffectEvent(() => {
    // Rangement raté : on reste, l'explication est à l'écran.
    if (rec.problem === 'failed' || (!kept && !leaving)) return;
    const here = onScreen();
    if (kept && (leaving || !here)) toast(t.publish.draftSaved, 'check');
    if (!here) return;
    if (leaving) goBack();
    else router.replace({ pathname: '/publish/[id]', params: { id: kept! } });
  });
  useEffect(() => {
    if (phase === 'idle') settled();
  }, [kept, leaving, phase]);

  const problems: Record<Exclude<RecorderProblem, null>, string> = {
    failed: t.record.failed, tooShort: t.record.tooShort, interrupted: t.record.interrupted, limitReached: t.record.limitReached,
  }; // prettier-ignore

  if (phase === 'askable' || phase === 'denied' || phase === 'refused' || phase === 'unavailable') {
    const why = {
      askable: t.record.micText,
      denied: t.record.micText,
      refused: t.record.micRefused,
      unavailable: t.record.micUnavailable,
    }[phase];
    return (
      <Frame>
        <View style={styles.center}>
          <Text variant="title" align="center" accessibilityRole="header">
            {t.record.micTitle}
          </Text>
          <Text color="textSoft" align="center">
            {why}
          </Text>
          {phase === 'denied' ? (
            <Button title={t.record.micSettings} onPress={() => void Linking.openSettings()} style={styles.centered} />
          ) : (
            <Button
              title={phase === 'askable' ? t.record.micAllow : t.actions.retry}
              onPress={start}
              style={styles.centered}
            />
          )}
          <Button kind="quiet" title={t.actions.back} onPress={goBack} style={styles.centered} />
        </View>
      </Frame>
    );
  }

  const stacked = width < NARROW || large || fontScale > 1.15;
  return (
    <Frame onBack={busy || saving ? askToLeave : undefined}>
      <ScrollView contentContainerStyle={styles.body} alwaysBounceVertical={false}>
        <View style={styles.top}>
          <Text variant={question ? 'title' : 'hero'} align="center" accessibilityRole="header">
            {question ?? t.record.ask}
          </Text>
          {phase === 'idle' ? (
            <Button
              kind="quiet"
              compact
              icon="redo"
              title={t.record.anotherQuestion}
              onPress={() => setAsked((asked ?? weekOf()) + 1)}
              style={styles.centered}
            />
          ) : null}
        </View>

        <VoiceDoor
          size={Math.min(190, height * 0.23)}
          active={phase === 'recording'}
          level={rec.level}
          icon={phase === 'recording' ? 'pause' : 'mic'}
          label={phase === 'recording' ? t.record.pause : phase === 'paused' ? t.record.resume : t.record.start}
          disabled={phase === 'starting' || saving}
          onPress={phase === 'recording' ? rec.pause : phase === 'paused' ? rec.resume : start}
        />

        <View style={styles.status}>
          {phase === 'idle' ? (
            <>
              <Text variant="label" align="center">
                {t.record.hint}
              </Text>
              <Text variant="small" color="textSoft" align="center">
                {t.record.limit}
              </Text>
            </>
          ) : phase === 'starting' || saving ? (
            <Spinner color={colors.warm} label={t.actions.loading} />
          ) : (
            <>
              <Text variant="hero" align="center" accessibilityLabel={spoken(elapsedMs)}>
                {clock(elapsedMs)}
              </Text>
              <Text color={left < WARN_MS ? 'warmText' : 'textSoft'} align="center" accessibilityLiveRegion="polite">
                {left < WARN_MS
                  ? t.record.remaining(clock(left))
                  : phase === 'paused'
                    ? t.record.paused
                    : t.record.listening}
              </Text>
            </>
          )}
          {rec.problem ? <Banner icon="alert">{problems[rec.problem]}</Banner> : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: insets.bottom + space.lg },
          stacked && styles.footerStacked,
          !busy && height < 640 && styles.footerGone,
        ]}
      >
        {busy ? (
          <>
            <Button
              kind="quiet"
              compact
              icon="redo"
              title={t.publish.redo}
              onPress={() => (rec.pause(), sheet.open('redo'))}
              style={stacked ? styles.full : styles.half}
            />
            <Button
              icon="check"
              title={t.record.finish}
              onPress={() => void rec.finish()}
              style={stacked ? styles.full : styles.half}
            />
          </>
        ) : null}
      </View>

      <Sheet
        visible={sheet.visible}
        title={sheet.step === 'leave' ? t.record.leaveTitle : t.record.discardTitle}
        onClose={sheet.close}
      >
        {sheet.step === 'redo' ? (
          <ConfirmBody
            text={t.record.discardText}
            action={t.record.discard}
            cancel={t.record.keepGoing}
            onClose={sheet.close}
            onConfirm={() => erase(false)}
          />
        ) : (
          <>
            <Text color="textSoft">{t.record.leaveText}</Text>
            <View style={styles.choices}>
              <Button
                wide
                title={t.record.leaveKeep}
                onPress={() => {
                  setLeaving(true);
                  sheet.close();
                  void rec.finish();
                }}
              />
              <Button
                wide
                kind="secondary"
                title={t.record.leaveContinue}
                onPress={() => {
                  sheet.close();
                  rec.resume();
                }}
              />
              <Button wide kind="danger" title={t.record.discardLeave} onPress={() => erase(true)} />
            </View>
          </>
        )}
      </Sheet>
    </Frame>
  );
}

function Frame({ children, onBack }: { children: ReactNode; onBack?: () => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.column}>
        <Header close title={t.record.title} onBack={onBack} />
        {children}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingHorizontal: space.xxl },
  centered: { alignSelf: 'center' },
  body: {
    flexGrow: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space.xxl,
    paddingTop: space.lg,
    gap: space.xxl,
  },
  top: { gap: space.sm, minHeight: 120, justifyContent: 'center' },
  status: { minHeight: 104, alignItems: 'center', justifyContent: 'center', gap: space.sm, alignSelf: 'stretch' },
  footer: {
    minHeight: 92,
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    alignItems: 'center',
  },
  footerStacked: { flexDirection: 'column-reverse', alignItems: 'stretch', gap: space.xs },
  // Sur un petit écran, la barre vide laisse sa place à la porte.
  footerGone: { display: 'none' },
  // Côte à côte, les deux boutons n'ont pas la même hauteur : ils se centrent l'un sur l'autre.
  half: { flex: 1, alignSelf: 'center' },
  full: { alignSelf: 'stretch' },
  choices: { gap: space.sm, paddingTop: space.sm },
}));
