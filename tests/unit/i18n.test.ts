import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { clock, duration, longDate, monthGrid, nearDate, shortDate } from '@/i18n/format';
import { LOCALE_CODES, LOCALES, pickLocale, scriptOf } from '@/i18n/locales';
import { breakAtComma, typeset } from '@/lib/typeset';
import { PLACES } from '@/content/places';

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
    // Des noms propres : ceux des applications de cartes, et la mention due à OpenStreetMap.
    const allowed =
      /^(place\.(apple|google|waze)|outing\.calendarGoogle|map\.credit|settings\.credits(Text)?|fields\.email)$/;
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
    expect([0, 1, 2, 7, 12, 100, 108].map(ar.messages.facts.places)).toEqual([
      '0 مكان', 'مكان واحد', 'مكانان', '7 أماكن', '12 مكانًا', '100 مكان', '108 أماكن',
    ]); // prettier-ignore
    expect([1, 2, 3, 11].map(ar.messages.outings.people)).toEqual(['شخص واحد', 'شخصان', '3 أشخاص', '11 شخصًا']);
    expect([1, 2, 3, 10, 11, 103].map(tn.messages.facts.places)).toEqual([
      'بلاصة وحدة', 'زوز بلايص', '3 بلايص', '10 بلايص', '11 بلاصة', '103 بلايص',
    ]); // prettier-ignore
    expect(tn.messages.time.inDays(2)).toBe('بعد يومين');
    expect([0, 1, 2].map(fr.messages.facts.places)).toEqual(['0 lieu', '1 lieu', '2 lieux']);
  });

  it('isole ce que les gens écrivent, pour que deux écritures ne se mélangent pas', () => {
    for (const code of LOCALE_CODES) {
      const { notices, notebook, auth, outing } = LOCALES[code].messages;
      for (const text of [notices.eveTitle('Selma'), notebook.hello('Selma'), auth.welcome('Selma'), outing.editStop('Selma')])
        expect(text).toContain('\u2068Selma\u2069');
    }
  }); // prettier-ignore

  it('aucun texte ne parle encore de l’ancienne application', () => {
    for (const code of LOCALE_CODES)
      for (const [key, text] of Object.entries(texts[code]!))
        expect({ key, text }).not.toEqual({ key, text: expect.stringMatching(/histoire|raconte|conteur|conteuse|حكاي|قصّة|قصّتان|قصص/i) });
  }); // prettier-ignore

  it('les polices savent écrire tous les caractères affichés', () => {
    // Marques de sens de lecture : elles ne se dessinent pas, aucun moteur de texte ne les demande à la police.
    const invisible = (c: number) => c >= 0x2066 && c <= 0x2069;
    const everything = new Set(
      Object.values(texts)
        .flatMap((t) => [...Object.values(t).map(typeset).join('')])
        .map((c) => c.codePointAt(0)!),
    );
    for (const { fr: a, ar: b, tn: c } of PLACES)
      for (const text of [a, b, c])
        for (const letter of [text.name, text.hook, text.about, text.tip, ...text.todo].map(typeset).join(''))
          everything.add(letter.codePointAt(0)!);
    for (const letter of 'ڨڤپéèêëàâîïôùûüçœÉ') everything.add(letter.codePointAt(0)!);
    for (const file of ['Zain-Regular.ttf', 'Zain-Bold.ttf', 'Zain-Black.ttf']) {
      const known = charsetOf(file);
      expect({
        file,
        missing: [...everything]
          .filter((c) => c > 32 && !invisible(c) && !known.has(c))
          .map((c) => String.fromCodePoint(c)),
      }).toEqual({ file, missing: [] });
    }
  });

  it('la calligraphie sait écrire le nom de chaque lieu', () => {
    const known = charsetOf('ArefRuqaa-Bold.ttf');
    for (const { sign } of PLACES)
      expect([sign, [...sign].filter((c) => !known.has(c.codePointAt(0)!))]).toEqual([sign, []]);
  });

  it('choisit la première langue du téléphone que HKEYA parle', () => {
    expect(pickLocale(['de', 'ar', 'fr'])).toBe('ar');
    expect(pickLocale(['aeb', 'ar'])).toBe('tn');
    expect(pickLocale(['en', null])).toBe('fr');
  });
});

describe('durées et dates', () => {
  it('écrit une durée comme on la dit', () => {
    expect([45, 60, 65, 180, 415].map((m) => duration(m, 'fr'))).toEqual(['45 min', '1 h', '1 h 05', '3 h', '6 h 55']);
    expect([45, 60, 120, 180, 90].map((m) => duration(m, 'ar'))).toEqual([
      '45 د',
      'ساعة',
      'ساعتان',
      '3 ساعات',
      '1 س 30 د',
    ]);
    expect(duration(120, 'tn')).toBe('ساعتين');
  });

  it('écrit une heure, et repasse par minuit', () => {
    expect([clock('09:00', 'fr'), clock('17:05', 'fr'), clock(1500, 'fr')]).toEqual(['9 h', '17 h 05', '1 h']);
    expect(clock('09:00', 'ar')).toBe('9:00');
  });

  it('situe un jour par rapport à aujourd’hui', () => {
    const now = '2026-12-31';
    const near = (day: string) => nearDate(day, 'fr', now);
    expect(['2026-12-31', '2027-01-01', '2026-12-30', '2027-01-03', '2026-12-28'].map(near)).toEqual([
      'aujourd’hui', 'demain', 'hier', 'dans 3 jours', 'il y a 3 jours',
    ]); // prettier-ignore
    expect(near('2027-01-20')).toBe('20 janv. 2027');
    // Autour du 1er janvier, l'année ne s'écrit pas ; plus loin, elle évite un doute.
    expect(longDate('2027-01-02', 'fr', now)).toBe('samedi 2 janvier');
    expect(longDate('2027-07-03', 'fr', now)).toBe('samedi 3 juillet 2027');
  });

  it('nomme les mois comme en Tunisie', () => {
    expect(shortDate('2027-01-01', 'fr', '2027-02-01')).toBe('1er janv.');
    expect(shortDate('2025-08-13', 'ar', '2027-02-01')).toBe('13 أوت 2025');
  });

  it('la grille d’un mois commence un lundi et contient tous ses jours', () => {
    for (const [year, month] of [[2027, 1], [2027, 2], [2028, 2], [2027, 8]] as const) {
      const days = monthGrid(year, month);
      expect(days.length % 7).toBe(0);
      expect(new Date(`${days[0]}T12:00:00`).getDay()).toBe(1);
      const prefix = `${year}-${String(month).padStart(2, '0')}`;
      expect(days.filter((day) => day.startsWith(prefix))).toHaveLength(new Date(year, month, 0).getDate());
    }
  }); // prettier-ignore
});

it('une ponctuation double ne passe jamais seule à la ligne', () => {
  expect(typeset('Et le carvi ? « Oui ! » : dit-elle')).toBe(
    'Et le carvi\u00a0? «\u00a0Oui\u00a0!\u00a0»\u00a0: dit-elle',
  );
  expect(typeset('ما هي؟')).toBe('ما هي؟');
});

it('un nombre garde son unité, et une heure reste entière', () => {
  expect(typeset('4 h sur place, jusqu’à 13 h 45')).toBe('4\u00a0h sur place, jusqu’à 13\u00a0h\u00a045');
  expect(typeset('45 min de route, environ 23 km')).toBe('45\u00a0min de route, environ 23\u00a0km');
  expect(typeset('1 س 30 د هناك، نحو 23 كم')).toBe('1\u00a0س\u00a030\u00a0د هناك، نحو 23\u00a0كم');
  // Un mot qui commence comme une unité n'en est pas une.
  expect(typeset('2 hôtes, 3 minarets, 3 ساعات')).toBe('2 hôtes, 3 minarets, 3 ساعات');
});

it('la date et le point de départ se séparent à la virgule', () => {
  expect(breakAtComma('dimanche 5 décembre, depuis La Manouba')).toBe(
    'dimanche 5 décembre, depuis\u00a0La\u00a0Manouba',
  );
  expect(breakAtComma('الأحد 5 ديسمبر، من سيدي بوزيد')).toBe('الأحد 5 ديسمبر، من\u00a0سيدي\u00a0بوزيد');
  expect(breakAtComma('La Manouba')).toBe('La Manouba');
});
