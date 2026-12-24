import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ago, clock, shortDate, spokenDuration } from '@/i18n/format';
import { LOCALE_CODES, LOCALES, pickLocale, scriptOf } from '@/i18n/locales';
import { typeset } from '@/lib/typeset';

type Tree = { [key: string]: string | string[] | Tree | ((...args: never[]) => string) };

/** Tous les textes d'une langue, à plat. Les phrases à trous sont appelées avec des valeurs reconnaissables. */
function flatten(tree: Tree, path = ''): Record<string, string> {
  return Object.assign(
    {},
    ...Object.entries(tree).map(([key, value]) => {
      const at = path ? `${path}.${key}` : key;
      if (typeof value === 'string') return { [at]: value };
      if (typeof value === 'function')
        return {
          [at]: (value as (...a: unknown[]) => string)(...Array.from({ length: value.length }, (_, i) => i + 5)),
        };
      if (Array.isArray(value)) return Object.fromEntries(value.map((v, i) => [`${at}.${i}`, v]));
      return flatten(value, at);
    }),
  );
}

const texts = Object.fromEntries(
  LOCALE_CODES.map((code) => [code, flatten(LOCALES[code].messages as unknown as Tree)]),
);

/** Caractères présents dans une police, lus dans sa table « cmap » (format 4 ou 12). */
function charsetOf(file: string): Set<number> {
  const b = readFileSync(join(__dirname, '../../assets/fonts', file));
  const tables = b.readUInt16BE(4);
  const entry = Array.from({ length: tables }, (_, i) => 12 + i * 16).find(
    (o) => b.toString('latin1', o, o + 4) === 'cmap',
  )!;
  const cmap = b.readUInt32BE(entry + 8);
  const found = new Set<number>();
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const t = cmap + b.readUInt32BE(cmap + 4 + i * 8 + 4);
    const format = b.readUInt16BE(t);
    if (format === 12) {
      for (let g = 0; g < b.readUInt32BE(t + 12); g++) {
        const o = t + 16 + g * 12;
        for (let c = b.readUInt32BE(o); c <= b.readUInt32BE(o + 4); c++) found.add(c);
      }
    } else if (format === 4) {
      const n = b.readUInt16BE(t + 6);
      for (let s = 0; s < n; s += 2)
        for (let c = b.readUInt16BE(t + 16 + n + s); c <= b.readUInt16BE(t + 14 + s) && c < 0xffff; c++) found.add(c);
    }
  }
  return found;
}

describe('traductions', () => {
  it.each(LOCALE_CODES)('%s : même jeu de textes que le français, aucun vide', (code) => {
    expect(Object.keys(texts[code]!).sort()).toEqual(Object.keys(texts.fr!).sort());
    expect(Object.entries(texts[code]!).filter(([, v]) => !v.trim())).toEqual([]);
  });

  it.each(['ar', 'tn'])('%s : aucun texte resté en lettres latines', (code) => {
    const allowed = /^(brand\.name|settings\.credits(Text)?|fields\.email)$/;
    const latin = Object.entries(texts[code]!).filter(
      ([key, v]) => !allowed.test(key) && scriptOf(v) === 'latin' && /[a-z]{2}/i.test(v),
    );
    expect(latin).toEqual([]);
  });

  it.each(LOCALE_CODES)('%s : chaque phrase à trous emploie toutes ses valeurs', (code) => {
    const forgotten: string[] = [];
    const visit = (tree: Tree, path: string) => {
      for (const [key, value] of Object.entries(tree)) {
        if (typeof value === 'function') {
          const names = Array.from({ length: value.length }, (_, i) => `§${i}§`);
          const reference = `${path}.${key}`
            .slice(1)
            .split('.')
            .reduce<unknown>((t, k) => (t as Tree)[k], LOCALES.fr.messages);
          // Certaines langues ont plusieurs accords : on ne vérifie que les valeurs textuelles, que le français emploie aussi.
          const inFrench = (reference as (...a: unknown[]) => string)(...names);
          const here = (value as (...a: unknown[]) => string)(...names);
          names.forEach((n) => inFrench.includes(n) && !here.includes(n) && forgotten.push(`${path}.${key} ${n}`));
        } else if (value && typeof value === 'object' && !Array.isArray(value)) visit(value, `${path}.${key}`);
      }
    };
    visit(LOCALES[code].messages as unknown as Tree, '');
    expect(forgotten).toEqual([]);
  });

  it('accorde le nom compté, y compris les centaines rondes de l’arabe', () => {
    const { ar, tn, fr } = LOCALES;
    expect([1, 2, 3, 11, 100, 103].map(ar.messages.inbox.unread)).toEqual([
      'إشعار غير مقروء', 'إشعاران غير مقروءين', '3 إشعارات غير مقروءة', '11 إشعارًا غير مقروء', '100 إشعار غير مقروء', '103 إشعارات غير مقروءة',
    ]); // prettier-ignore
    expect([1, 2, 3, 11].map(ar.messages.story.thanksCount)).toEqual([
      'كلمة شكر',
      'كلمتا شكر',
      '3 كلمات شكر',
      '11 كلمة شكر',
    ]);
    expect([0, 1, 2, 7, 12, 100, 108].map((n) => ar.messages.explore.results(n, false))).toEqual([
      '0 قصّة', 'قصّة واحدة', 'قصّتان', '7 قصص', '12 قصّة', '100 قصّة', '108 قصص',
    ]); // prettier-ignore
    expect(ar.messages.explore.results(108, true)).toBe('أكثر من 108 قصص');
    expect([0, 1, 2, 3, 10, 11, 103].map(tn.messages.profile.told)).toEqual([
      '0 حكاية', 'حكاية وحدة', 'زوز حكايات', '3 حكايات', '10 حكايات', '11 حكاية', '103 حكايات',
    ]); // prettier-ignore
    expect(tn.messages.time.days(2)).toBe('عندها يومين');
    expect([0, 1, 2].map(fr.messages.story.thanksCount)).toEqual(['0 merci', '1 merci', '2 mercis']);
  });

  it('isole les noms et les titres, pour que deux écritures ne se mélangent pas', () => {
    for (const code of LOCALE_CODES) {
      const { inbox, story, safety } = LOCALES[code].messages;
      for (const text of [inbox.newStory('Selma', 'La peau'), story.by('Selma'), safety.blockTitle('Selma')]) {
        expect(text).toContain('\u2068Selma\u2069');
      }
      expect(inbox.newStory('Selma', 'La peau')).toContain('\u2068La peau\u2069');
    }
  });

  it('les polices savent écrire tous les caractères affichés', () => {
    // Marques de sens de lecture : elles ne se dessinent pas, aucun moteur de texte ne les demande à la police.
    const invisible = (c: number) => c >= 0x2066 && c <= 0x2069;
    const everything = new Set(
      Object.values(texts)
        .flatMap((t) => [...Object.values(t).map(typeset).join('')])
        .map((c) => c.codePointAt(0)!),
    );
    for (const file of [
      'HkeyaKufi-SemiBold.ttf',
      'ReadexPro-Regular.ttf',
      'ReadexPro-Medium.ttf',
      'ReadexPro-SemiBold.ttf',
    ]) {
      const known = charsetOf(file);
      expect({
        file,
        missing: [...everything]
          .filter((c) => c > 32 && !invisible(c) && !known.has(c))
          .map((c) => String.fromCodePoint(c)),
      }).toEqual({ file, missing: [] });
    }
  });

  it('choisit la première langue du téléphone que HKEYA parle', () => {
    expect(pickLocale(['de', 'ar', 'fr'])).toBe('ar');
    expect(pickLocale(['aeb', 'ar'])).toBe('tn');
    expect(pickLocale(['en', null])).toBe('fr');
  });
});

describe('durées et dates', () => {
  it('écrit une durée', () => {
    expect([0, 999, 65_000, 599_400, 3_661_000].map(clock)).toEqual(['0:00', '0:01', '1:05', '9:59', '1:01:01']);
    expect(spokenDuration(61_000, 'fr')).toBe('1 minute 1 seconde');
    expect(spokenDuration(0, 'fr')).toBe('0 seconde');
  });

  it('situe un moment par rapport à maintenant', () => {
    const now = new Date(2026, 11, 24, 10, 0).getTime();
    const at = (ms: number) => ago(new Date(now - ms).toISOString(), 'fr', now);
    expect(at(20_000)).toBe('à l’instant');
    expect(at(5 * 60_000)).toBe('il y a 5 min');
    expect(at(3 * 3_600_000)).toBe('il y a 3 h');
    expect(at(11 * 3_600_000)).toBe('hier');
    expect(at(3 * 86_400_000)).toBe('il y a 3 jours');
    expect(at(40 * 86_400_000)).toBe('14 nov.');
    // L'année ne s'écrit que si elle change.
    expect(at(400 * 86_400_000)).toBe('19 nov. 2025');
  });

  it('nomme les mois comme en Tunisie', () => {
    expect(shortDate(new Date(2025, 0, 1).toISOString(), 'fr')).toBe('1er janv. 2025');
    expect(shortDate(new Date(2025, 7, 13).toISOString(), 'ar')).toBe('13 أوت 2025');
  });
});

it('une ponctuation double ne passe jamais seule à la ligne', () => {
  expect(typeset('Et le carvi ? « Oui ! » : dit-elle')).toBe(
    'Et le carvi\u00a0? «\u00a0Oui\u00a0!\u00a0»\u00a0: dit-elle',
  );
  expect(typeset('ما هي؟')).toBe('ما هي؟');
});
