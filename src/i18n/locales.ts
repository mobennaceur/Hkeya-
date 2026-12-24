import type { Lang } from '@/lib/domain';

import { ar } from './messages/ar';
import { fr, type Messages } from './messages/fr';
import { tn } from './messages/tn';

export type Direction = 'ltr' | 'rtl';
export type Script = 'latin' | 'arabic';

export interface LocaleDefinition {
  /** Nom de la langue dans cette langue : c'est ainsi qu'on la retrouve quand on s'est trompé. */
  readonly label: string;
  readonly direction: Direction;
  readonly script: Script;
  /** Balise BCP 47, pour les lecteurs d'écran et le formatage des dates. */
  readonly tag: string;
  /** Langue d'histoire proposée d'abord à qui lit l'application dans cette langue. */
  readonly story: Lang;
  /** Virgule de cette écriture, pour les énumérations. */
  readonly comma: string;
  readonly messages: Messages;
}

/** Ajouter une langue = ajouter une entrée ici et son fichier dans `messages/`. Rien d'autre à toucher. */
export const LOCALES = {
  fr: {
    label: 'Français',
    direction: 'ltr',
    script: 'latin',
    tag: 'fr-TN',
    story: 'fr',
    comma: ', ',
    messages: fr,
  },
  ar: {
    label: 'العربيّة',
    direction: 'rtl',
    script: 'arabic',
    tag: 'ar-TN',
    story: 'ar',
    comma: '، ',
    messages: ar,
  },
  tn: {
    label: 'تونسي',
    direction: 'rtl',
    script: 'arabic',
    tag: 'aeb-Arab-TN',
    story: 'tn',
    comma: '، ',
    messages: tn,
  },
} as const satisfies Record<string, LocaleDefinition>;

export type LocaleCode = keyof typeof LOCALES;
export const LOCALE_CODES = Object.keys(LOCALES) as LocaleCode[];

/** Première langue du téléphone que HKEYA parle, sinon le français. */
export function pickLocale(deviceLanguages: readonly (string | null | undefined)[]): LocaleCode {
  for (const code of deviceLanguages) {
    if (code === 'aeb') return 'tn';
    if (code && code in LOCALES) return code as LocaleCode;
  }
  return 'fr';
}

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Écriture d'un texte saisi par quelqu'un, quelle que soit la langue de l'interface. */
export const scriptOf = (text: string): Script => (ARABIC.test(text) ? 'arabic' : 'latin');
