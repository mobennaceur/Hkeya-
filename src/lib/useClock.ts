import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

const MINUTE = 60_000;

const readers = new Set<() => void>();
const tick = () => readers.forEach((notify) => notify());

/** Une seule minuterie pour tous les écrans, arrêtée dès que plus personne ne lit l'heure. */
function start() {
  const timer = setInterval(tick, MINUTE);
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') tick();
  });
  return () => {
    clearInterval(timer);
    subscription.remove();
  };
}
let stop: (() => void) | null = null;

const subscribe = (notify: () => void) => {
  readers.add(notify);
  stop ??= start();
  return () => {
    readers.delete(notify);
    if (readers.size) return;
    stop?.();
    stop = null;
  };
};

/**
 * Lit l'heure dans un écran. Le compilateur React garde le résultat de tout calcul dont les entrées ne changent pas,
 * et l'heure n'est pas une entrée : sans cet abonnement, une application restée ouverte vivrait éternellement le même jour.
 * `read` renvoie un nombre ou un texte, pour que l'écran ne se redessine que s'il change.
 */
export const useClock = <T extends string | number>(read: () => T): T => useSyncExternalStore(subscribe, read, read);

export const hourNow = () => new Date().getHours();
