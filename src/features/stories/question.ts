import type { Messages } from '@/i18n/messages/fr';

const WEEK = 7 * 86_400_000;

/** Même question pour tout le monde du lundi au dimanche. Le 5 janvier 1970 était un lundi. */
export const weekOf = () => Math.floor((Date.now() - 4 * 86_400_000) / WEEK);
export const questionAt = (t: Messages, index: number) =>
  t.home.questions[((index % t.home.questions.length) + t.home.questions.length) % t.home.questions.length]!;
