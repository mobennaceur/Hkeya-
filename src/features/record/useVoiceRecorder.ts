import {
  AudioQuality,
  getRecordingPermissionsAsync,
  IOSOutputFormat,
  type RecordingOptions,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { player } from '@/features/player/store';
import { LIMITS } from '@/lib/domain';
import { haptics } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { setPlaybackMode, setRecordingMode } from '@/services/audio/engine';
import { recordings } from '@/services/recordings';

/** Une voix, en mono : dix minutes pèsent moins de 5 Mo, ce qui passe sur une connexion mobile moyenne. */
const VOICE: RecordingOptions = {
  isMeteringEnabled: true,
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: {
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.HIGH,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: webType(), bitsPerSecond: 64000 },
};

/** MP4 si le navigateur sait l'écrire : c'est le seul format que tous les téléphones sauront relire. */
function webType(): string {
  if (Platform.OS !== 'web' || typeof MediaRecorder === 'undefined') return 'audio/webm';
  return (
    ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported(type)) ??
    'audio/webm'
  );
}

export type RecorderPhase =
  | 'idle'
  | 'starting'
  | 'recording'
  | 'paused'
  | 'saving'
  /** Refus que la personne peut encore lever ici. */
  | 'askable'
  /** Refus définitif : il faut passer par les réglages du téléphone. */
  | 'denied'
  /** Refus du navigateur : l'autorisation se donne dans sa barre d'adresse. */
  | 'refused'
  /** Pas de micro du tout : navigateur ancien, appareil sans micro. */
  | 'unavailable';

export interface Take {
  readonly id: string;
  readonly recording: string;
  readonly durationMs: number;
}

export type RecorderProblem = 'failed' | 'tooShort' | 'interrupted' | 'limitReached' | null;

const TICK_MS = 100;
const AWAKE = 'hkeya.recording';
const CAN_START: readonly RecorderPhase[] = ['idle', 'askable', 'denied', 'refused', 'unavailable'];

/** Dans un navigateur, « pas de micro » et « micro refusé » se ressemblent : on regarde s'il en existe un. */
async function webObstacle(): Promise<RecorderPhase> {
  const devices = await navigator.mediaDevices?.enumerateDevices().catch(() => []);
  return devices?.some((d) => d.kind === 'audioinput') ? 'refused' : 'unavailable';
}

/** Niveau sonore entre 0 et 1, à partir des décibels du micro (−50 dB : pièce calme, −8 dB : voix proche). */
export const levelOf = (metering: number | undefined) => Math.max(0, Math.min(1, ((metering ?? -160) + 50) / 42));

export function useVoiceRecorder(onTake: (take: Take, reason: RecorderProblem) => void) {
  const recorder = useAudioRecorder(VOICE);
  const [meter, setMeter] = useState({ elapsedMs: 0, level: 0 });
  const [phase, setPhase] = useState<RecorderPhase>('idle');
  const [problem, setProblem] = useState<RecorderProblem>(null);
  const phaseRef = useRef(phase);
  const elapsedRef = useRef(0);
  const go = useCallback((next: RecorderPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const start = useCallback(async () => {
    if (!CAN_START.includes(phaseRef.current)) return;
    setProblem(null);
    go('starting');
    try {
      let permission = await getRecordingPermissionsAsync();
      if (!permission.granted) permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        go(Platform.OS === 'web' ? await webObstacle() : permission.canAskAgain ? 'askable' : 'denied');
        return;
      }
      player.close();
      await setRecordingMode();
      await recorder.prepareToRecordAsync();
      elapsedRef.current = 0;
      setMeter({ elapsedMs: 0, level: 0 });
      recorder.record();
      haptics.door();
      go('recording');
    } catch (error) {
      // Un micro resté à moitié préparé ferait échouer l'essai suivant.
      await recorder.stop().catch(() => undefined);
      await setPlaybackMode().catch(() => undefined);
      const obstacle = Platform.OS === 'web' ? await webObstacle() : null;
      if (obstacle === 'unavailable' || (obstacle && (error as Error).name === 'NotAllowedError')) return go(obstacle);
      setProblem('failed');
      go('idle');
    }
  }, [go, recorder]);

  const finish = useCallback(
    async (reason: RecorderProblem = null) => {
      if (phaseRef.current !== 'recording' && phaseRef.current !== 'paused') return;
      const durationMs = elapsedRef.current;
      go('saving');
      // Sur un téléphone, le fichier se connaît avant l'arrêt : si l'écran se ferme entre-temps, l'enregistreur n'existe plus pour
      // le dire. Un navigateur ne le donne qu'après, et rendrait ici la prise d'avant.
      const early = Platform.OS === 'web' ? null : recorder.uri;
      try {
        await recorder.stop();
        // Un réglage audio refusé ne doit pas coûter la prise.
        await setPlaybackMode().catch(() => undefined);
        haptics.door();
        if (durationMs < LIMITS.minRecordingMs) {
          setProblem('tooShort');
          go('idle');
          return;
        }
        const uri = early ?? recorder.uri;
        if (!uri) throw new Error('enregistrement sans fichier');
        const id = newId();
        const recording = await recordings.keep(uri, id);
        setProblem(reason);
        go('idle');
        onTake({ id, recording, durationMs: Math.min(durationMs, LIMITS.maxRecordingMs) }, reason);
      } catch {
        setProblem('failed');
        go('idle');
      }
    },
    [go, onTake, recorder],
  );

  const pause = useCallback(() => {
    if (phaseRef.current !== 'recording') return;
    recorder.pause();
    haptics.press();
    go('paused');
  }, [go, recorder]);

  const resume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    setProblem(null);
    recorder.record();
    haptics.press();
    go('recording');
  }, [go, recorder]);

  /** Le système a coupé le micro, ou l'application passe derrière une autre : on s'arrête en gardant la prise. */
  const interrupt = useCallback(() => {
    // Sans cet arrêt explicite, le téléphone reprendrait l'enregistrement tout seul, à l'insu de la personne.
    recorder.pause();
    setProblem('interrupted');
    go('paused');
  }, [go, recorder]);

  const discard = useCallback(async () => {
    if (phaseRef.current !== 'recording' && phaseRef.current !== 'paused') return;
    go('saving');
    await recorder.stop().catch(() => undefined);
    await setPlaybackMode().catch(() => undefined);
    setProblem(null);
    go('idle');
  }, [go, recorder]);

  useEffect(() => {
    if (phase !== 'recording') return;
    let heard = false;
    const timer = setInterval(() => {
      // L'arrêt est déjà lancé : le micro qui se coupe n'est pas une interruption.
      if (phaseRef.current !== 'recording') return;
      const status = recorder.getStatus();
      heard ||= status.isRecording;
      // Le compteur du système retombe à zéro à l'arrêt : on garde la dernière valeur vue.
      if (status.durationMillis > 0) elapsedRef.current = status.durationMillis;
      setMeter({ elapsedMs: elapsedRef.current, level: levelOf(status.metering) });
      if (heard && !status.isRecording) interrupt();
      else if (elapsedRef.current >= LIMITS.maxRecordingMs) {
        // Dix minutes : on s'arrête proprement, rien n'est perdu.
        void finish('limitReached');
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [finish, interrupt, phase, recorder]);

  // Un écran qui s'éteint au milieu d'une histoire couperait le micro.
  useEffect(() => {
    if (phase !== 'recording') return;
    void activateKeepAwakeAsync(AWAKE).catch(() => undefined);
    return () => void deactivateKeepAwake(AWAKE).catch(() => undefined);
  }, [phase]);

  // Un navigateur continue d'enregistrer dans un onglet caché ; un téléphone, non.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' && phaseRef.current === 'recording') {
        elapsedRef.current = Math.max(elapsedRef.current, recorder.getStatus().durationMillis);
        setMeter({ elapsedMs: elapsedRef.current, level: 0 });
        interrupt();
      }
      // De retour des réglages, où la personne vient peut-être d'autoriser le micro.
      if (state === 'active' && phaseRef.current === 'denied') {
        getRecordingPermissionsAsync()
          .then((permission) => permission.granted && phaseRef.current === 'denied' && go('idle'))
          .catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [go, interrupt, recorder]);

  const level = phase === 'recording' ? meter.level : 0;
  return { phase, problem, elapsedMs: meter.elapsedMs, level, start, pause, resume, finish, discard };
}
