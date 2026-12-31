/** Attaques contre les règles d'accès : chaque essai passe par l'API publique, comme le ferait une application modifiée. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { createClient } from '@supabase/supabase-js';

import { PLACES } from '../../src/content/places.ts';
import { oneLine, tidy } from '../../src/lib/clean.ts';
import { KINDS, REGIONS } from '../../src/lib/domain.ts';
import { normalize } from '../../src/lib/search.ts';

import { startBackend } from './server.mjs';

let backend;
const client = () =>
  createClient('http://localhost', backend.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => backend.fetch(new Request(input, init)) },
  });

async function join(name, password = 'couscous1') {
  const db = client();
  const { data, error } = await db.auth.signUp({
    email: `${crypto.randomUUID()}@exemple.tn`,
    password,
    options: { data: { name } },
  });
  assert.equal(error, null);
  return { db, id: data.user.id };
}
/** Accès direct à la base, comme l'éditeur SQL de Supabase : pour vieillir un envoi ou rendre une décision. */
const sql = async (query, ...params) => (await backend.db.query(query, params)).rows;
/** Une écriture refusée renvoie une erreur, ou ne touche aucune ligne. */
const denied = ({ data, error }) => assert.ok(error || !data?.length, `accès accordé à tort : ${JSON.stringify(data)}`);
const granted = ({ data, error }) => {
  assert.equal(error, null, error?.message);
  return data;
};

const outing = (over = {}) => ({
  id: crypto.randomUUID(),
  title: 'Zaghouan',
  day: '2027-01-02',
  starts_at: '09:00',
  from_region: 'tunis',
  note: 'Appeler tata Fatma',
  stops: [
    { id: 'a', place_id: 'zaghouan', label: '', minutes: 180 },
    { id: 'b', place_id: null, label: 'Déjeuner', minutes: 60 },
  ],
  people: ['Leïla', 'Youssef'],
  pack: [{ id: 'p', text: 'De l’eau', done: false }],
  ...over,
});
const suggestion = (who, over = {}) => ({
  id: crypto.randomUUID(),
  user_id: who.id,
  name: 'Plage de Rimel',
  region: 'bizerte',
  kind: 'sea',
  text: 'Une longue plage calme, avec des dunes derrière.',
  ...over,
});

let leila, karim, trip;
before(async () => {
  backend = await startBackend();
  [leila, karim] = [await join('Leïla'), await join('Karim')];
  trip = outing();
  granted(await leila.db.rpc('save_outing', { p_outing: trip }));
  granted(await leila.db.from('saves').insert({ user_id: leila.id, place_id: 'djerba' }).select('place_id'));
  granted(
    await leila.db.from('visits').insert({ user_id: leila.id, place_id: 'el-jem', day: '2026-10-04', note: 'Superbe' }),
  );
  granted(await leila.db.from('suggestions').insert(suggestion(leila)).select('id'));
});
after(() => backend.close());

describe('vie privée', () => {
  const OWNED = [
    'profiles',
    'saves',
    'visits',
    'outings',
    'outing_stops',
    'outing_people',
    'outing_pack',
    'suggestions',
  ];

  it('rien de ce qu’une personne garde ne se lit chez une autre, ni pour un visiteur', async () => {
    for (const table of OWNED) {
      assert.ok(granted(await leila.db.from(table).select('*')).length, `${table} : sa propriétaire la lit`);
      denied(await client().from(table).select('*'));
      const others = await karim.db.from(table).select('*');
      if (table === 'profiles')
        assert.deepEqual(
          granted(others).map((p) => p.id),
          [karim.id],
        );
      else denied(others);
    }
  });

  it('connaître un identifiant ne suffit pas', async () => {
    denied(await karim.db.from('outings').select('*').eq('id', trip.id));
    denied(await karim.db.from('outings').select('*, outing_people(*)').eq('id', trip.id));
    denied(await karim.db.from('outing_people').select('*').eq('outing_id', trip.id));
    denied(await karim.db.from('profiles').select('*').eq('id', leila.id));
  });

  it('l’adresse e-mail n’apparaît dans aucune table publique', async () => {
    for (const table of OWNED) {
      const rows = granted(await leila.db.from(table).select('*'));
      assert.ok(!JSON.stringify(rows).includes('@exemple.tn'), table);
    }
    assert.ok((await leila.db.schema('auth').from('users').select('*')).error);
  });
});

describe('écrire chez une autre personne', () => {
  it('on ne garde, ne visite et ne propose rien en son nom', async () => {
    denied(await karim.db.from('saves').insert({ user_id: leila.id, place_id: 'douz' }).select());
    denied(await karim.db.from('visits').insert({ user_id: leila.id, place_id: 'douz', day: '2026-01-01' }).select());
    denied(await karim.db.from('suggestions').insert(suggestion(leila)).select('id'));
    denied(await client().from('saves').insert({ user_id: leila.id, place_id: 'douz' }).select());
  });

  it('on ne récrit pas sa sortie, même en connaissant son identifiant', async () => {
    const { error } = await karim.db.rpc('save_outing', { p_outing: { ...trip, title: 'Volée' } });
    assert.equal(error?.code, '42501');
    const [kept] = granted(await leila.db.from('outings').select('title').eq('id', trip.id));
    assert.equal(kept.title, 'Zaghouan');
    assert.equal(granted(await leila.db.from('outing_stops').select('*').eq('outing_id', trip.id)).length, 2);
  });

  it('on n’efface rien chez elle', async () => {
    denied(await karim.db.from('outings').delete().eq('id', trip.id).select());
    denied(await karim.db.from('saves').delete().eq('user_id', leila.id).select());
    denied(await karim.db.from('visits').delete().eq('user_id', leila.id).select());
    denied(await karim.db.from('suggestions').delete().eq('user_id', leila.id).select());
    assert.equal(granted(await leila.db.from('saves').select('place_id')).length, 1);
  });

  it('on ne change pas son nom, et une visite ne se donne pas à quelqu’un d’autre', async () => {
    denied(await karim.db.from('profiles').update({ name: 'Piraté' }).eq('id', leila.id).select());
    denied(await leila.db.from('visits').update({ user_id: karim.id }).eq('place_id', 'el-jem').select());
  });

  it('un visiteur n’enregistre pas de sortie et ne supprime aucun compte', async () => {
    assert.ok((await client().rpc('save_outing', { p_outing: outing() })).error);
    assert.ok((await client().rpc('delete_my_account')).error);
  });
});

describe('contourner les règles', () => {
  it('une sortie ne s’écrit que par la fonction qui la vérifie', async () => {
    const { db, id } = karim;
    const row = { id: crypto.randomUUID(), user_id: id, day: '2027-01-02', starts_at: '09:00', from_region: 'tunis' };
    assert.ok((await db.from('outings').insert(row)).error);
    assert.ok((await leila.db.from('outings').update({ title: 'Directe' }).eq('id', trip.id)).error);
    assert.ok((await leila.db.from('outing_people').insert({ outing_id: trip.id, position: 9, name: 'X' })).error);
    assert.ok((await leila.db.from('outing_pack').delete().eq('outing_id', trip.id)).error);
  });

  it('l’état d’une proposition ne se choisit pas, et une proposition traitée ne se retire plus', async () => {
    const row = suggestion(karim);
    assert.ok((await karim.db.from('suggestions').insert({ ...row, status: 'accepted' })).error);
    granted(await karim.db.from('suggestions').insert(row).select('id'));
    assert.ok((await karim.db.from('suggestions').update({ status: 'accepted' }).eq('id', row.id)).error);
    await sql(`update public.suggestions set status = 'accepted' where id = $1`, row.id);
    denied(await karim.db.from('suggestions').delete().eq('id', row.id).select());
  });

  it('dix propositions par jour, même envoyées ensemble, même retirées entre-temps', async () => {
    const who = await join('Pressé');
    const send = (row = suggestion(who)) => who.db.from('suggestions').insert(row).select('id');
    const answers = await Promise.all(Array.from({ length: 14 }, () => send()));
    assert.equal(answers.filter((a) => !a.error).length, 10);
    assert.ok(answers.every((a) => !a.error || a.error.message === 'daily_limit'));
    granted(await who.db.from('suggestions').delete().eq('user_id', who.id).select());
    assert.equal((await send()).error?.message, 'daily_limit');
    await sql(`update private.sent_suggestions set sent_at = now() - interval '25 hours' where user_id = $1`, who.id);
    granted(await send());
  });

  it('un envoi répété après une coupure ne fait ni doublon, ni deux envois dans la limite', async () => {
    const who = await join('Coupée');
    const row = suggestion(who);
    for (let i = 0; i < 12; i++)
      granted(await who.db.from('suggestions').upsert(row, { ignoreDuplicates: true, onConflict: 'id' }).select('id'));
    assert.equal(granted(await who.db.from('suggestions').select('id')).length, 1);
  });

  it('les limites d’une sortie sont tenues par la base', async () => {
    const save = (over) => karim.db.rpc('save_outing', { p_outing: outing(over) });
    const stop = { id: 'x', place_id: 'douz', label: '', minutes: 60 };
    for (const over of [
      { stops: Array(9).fill(stop) },
      { people: Array(21).fill('Sami') },
      { pack: Array(41).fill({ id: 'p', text: 'Eau', done: false }) },
      { title: 'x'.repeat(61) },
      { note: 'x'.repeat(601) },
      { from_region: 'paris' },
      { day: '1999-01-01' },
      { stops: [{ ...stop, minutes: 0 }] },
      { stops: [{ ...stop, place_id: 'atlantide' }] },
      { stops: [{ ...stop, place_id: null }] },
      { people: ['   '] },
    ])
      assert.ok((await save(over)).error, JSON.stringify(over).slice(0, 80));
    assert.equal(granted(await karim.db.from('outings').select('id')).length, 0, 'un refus n’en laisse pas la moitié');
  });

  it('deux cents sorties par personne, pas une de plus', async () => {
    const who = await join('Voyageur');
    await sql(
      `insert into public.outings (id, user_id, day, starts_at, from_region)
       select gen_random_uuid(), $1, '2027-01-02', '09:00', 'tunis' from generate_series(1, 199)`,
      who.id,
    );
    const last = outing();
    granted(await who.db.rpc('save_outing', { p_outing: last }));
    assert.equal((await who.db.rpc('save_outing', { p_outing: outing() })).error?.message, 'too_many');
    granted(await who.db.rpc('save_outing', { p_outing: { ...last, title: 'Modifiée' } }));
  });

  it('personne ne parle au nom de HKEYA', async () => {
    for (const name of [
      'HKEYA',
      'Équipe Hkéya',
      'حِكاية',
      'فريق حكاية',
      'HK\u200bEYA',
      'H\u00adKEYA',
      'x',
      'x'.repeat(41),
    ])
      assert.ok((await karim.db.from('profiles').update({ name }).eq('id', karim.id)).error, name);
    const { db, id } = await join('HKEYA');
    assert.match(granted(await db.from('profiles').select('name').eq('id', id))[0].name, /^Visiteur \d{4}$/);
  });

  it('la liste des lieux est publique, et personne n’y écrit', async () => {
    const rows = granted(await client().from('places').select('id, region'));
    assert.deepEqual(rows.map((p) => p.id).sort(), PLACES.map((p) => p.id).sort());
    for (const { db } of [leila, { db: client() }]) {
      denied(await db.from('places').insert({ id: 'faux', region: 'tunis', name: 'Faux' }).select());
      denied(await db.from('places').update({ name: 'Autre' }).eq('id', 'douz').select());
      denied(await db.from('places').delete().eq('id', 'douz').select());
    }
  });

  it('les fonctions et les tables internes ne s’appellent pas', async () => {
    for (const name of ['on_new_user', 'before_suggestion', 'clean_visit', 'one_line']) {
      assert.ok((await karim.db.rpc(name)).error, name);
      assert.ok((await karim.db.schema('private').rpc(name)).error, name);
    }
    assert.ok((await karim.db.schema('private').from('sent_suggestions').select('*')).error);
  });
});

describe('textes', () => {
  it('l’application et la base nettoient et comparent les textes de la même façon', async () => {
    const ranges = [[1, 0x24f], [0x300, 0x36f], [0x600, 0x6ff], [0x1e00, 0x1eff], [0x2000, 0x206f], [0xfb50, 0xfdff], [0xfe70, 0xfeff]]; // prettier-ignore
    const texts = ranges.flatMap(([from, to]) =>
      Array.from({ length: to - from + 1 }, (_, i) => `a${String.fromCodePoint(from + i)}b`),
    );
    texts.push('  Deux\n  mots\t', 'ÉLYSSA et son frère', 'شَاطِئ ڨابس', 'HK\u200bEYA', '👩‍👩‍👧 famille', '\u202eeyekh');
    const rows = await sql(
      `select public.hkeya_normalize(x) as plat, private.tidy(x) as propre, private.one_line(x) as ligne
       from unnest($1::text[]) with ordinality as t (x, n) order by n`,
      texts,
    );
    const wrong = texts.flatMap((x, i) => {
      const expected = { plat: normalize(x), propre: tidy(x), ligne: oneLine(x) };
      return JSON.stringify(rows[i]) === JSON.stringify(expected)
        ? []
        : [{ code: x.codePointAt(1).toString(16), base: rows[i], application: expected }];
    });
    assert.deepEqual(wrong, []);
  });

  it('ni des mégaoctets d’espaces, ni un caractère qui retourne la ligne', async () => {
    const blank = ' '.repeat(300_000);
    granted(
      await karim.db
        .from('profiles')
        .update({ name: `Karim${blank}` })
        .eq('id', karim.id)
        .select(),
    );
    granted(
      await karim.db.rpc('save_outing', {
        p_outing: outing({ title: `\u202eZaghouan${blank}`, people: ['Sami\n\nB.'] }),
      }),
    );
    const [row] = granted(await karim.db.from('outings').select('title, outing_people(name)'));
    assert.deepEqual(row, { title: 'Zaghouan', outing_people: [{ name: 'Sami B.' }] });
    assert.equal(granted(await karim.db.from('profiles').select('name'))[0].name, 'Karim');
  });

  it('les gouvernorats et les envies de la base sont ceux de l’application', async () => {
    const values = async (domain) =>
      [
        ...(
          await sql(`select pg_get_constraintdef(oid) as rule from pg_constraint where contypid = $1::regtype`, domain)
        )[0].rule.matchAll(/'([a-z]+)'/g),
      ].map((m) => m[1]);
    assert.deepEqual(await values('public.region'), [...REGIONS]);
    assert.deepEqual(await values('public.kind'), [...KINDS]);
  });
});

describe('quitter HKEYA', () => {
  it('supprimer son compte efface tout ce qu’il contenait, et rien chez les autres', async () => {
    const who = await join('Partante');
    const theirs = outing();
    granted(await who.db.rpc('save_outing', { p_outing: theirs }));
    granted(await who.db.from('saves').insert({ user_id: who.id, place_id: 'douz' }).select('place_id'));
    granted(await who.db.from('suggestions').insert(suggestion(who)).select('id'));
    granted(await who.db.rpc('delete_my_account'));
    for (const [table, column] of [
      ['public.profiles', 'id'],
      ['public.saves', 'user_id'],
      ['public.outings', 'user_id'],
      ['public.suggestions', 'user_id'],
      ['private.sent_suggestions', 'user_id'],
      ['auth.users', 'id'],
    ])
      assert.equal((await sql(`select from ${table} where ${column} = $1`, who.id)).length, 0, table);
    assert.equal((await sql(`select from public.outing_stops where outing_id = $1`, theirs.id)).length, 0);
    assert.equal(granted(await leila.db.from('outings').select('id')).length, 1);
  });

  it('chaque table publique est protégée par des règles', async () => {
    const open = await sql(
      `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v', 'm') and not relrowsecurity`,
    );
    assert.deepEqual(open, []);
  });
});
