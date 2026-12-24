/** Attaques contre les règles d'accès : chaque essai passe par l'API publique, comme le ferait une application modifiée. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { createClient } from '@supabase/supabase-js';

import { oneLine, tidy } from '../../src/lib/clean.ts';
import { normalize } from '../../src/lib/search.ts';

import { clean } from './clean.mjs';
import { startBackend } from './server.mjs';

let backend;
const client = (key) =>
  createClient('http://localhost', key ?? backend.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => backend.fetch(new Request(input, init)) },
  });

const people = {};
async function join(name) {
  const db = client();
  const { data, error } = await db.auth.signUp({
    email: `${name}@exemple.tn`,
    password: 'couscous1',
    options: { data: { name } },
  });
  assert.equal(error, null);
  people[name] = { db, id: data.user.id };
  return people[name];
}
const voice = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/mp4' });
/** Les colonnes qu'un compte a le droit de lire. Demander « * » serait refusé pour une autre raison que celle qu'on éprouve. */
const STORY = 'id, author_id, title, visibility, status';
const announce = async ({ db }, draft = `${crypto.randomUUID()}.m4a`) => {
  const { data, error } = await db.rpc('announce_recording', { p_draft: draft });
  assert.equal(error, null, error?.message);
  return data;
};
const upload = ({ db }, path, body = voice) =>
  db.storage.from('stories').upload(path, body, { contentType: 'audio/mp4' });
const insert = ({ db, id }, audio_path, over = {}) =>
  db
    .from('stories')
    .insert({
      author_id: id,
      title: 'Une histoire',
      lang: 'fr',
      theme: 'houma',
      duration_ms: 5000,
      audio_path,
      ...over,
    })
    .select('id')
    .single();
async function tell(who, over = {}) {
  const audio_path = await announce(who);
  assert.equal((await upload(who, audio_path)).error, null);
  const { data, error } = await insert(who, audio_path, over);
  assert.equal(error, null, error?.message);
  return { id: data.id, audio_path };
}
/** Accès direct à la base, comme l'éditeur SQL de Supabase : pour vieillir un compte ou rendre une décision de modération. */
const sql = async (query, ...params) => (await backend.db.query(query, params)).rows;
const age = (who, days) =>
  sql(`update public.profiles set created_at = now() - $1::int * interval '1 day' where id = $2`, days, who.id);
/** Une écriture refusée renvoie une erreur, ou ne touche aucune ligne. */
const denied = ({ data, error }) => assert.ok(error || !data?.length, `accès accordé à tort : ${JSON.stringify(data)}`);

let secret, open;
before(async () => {
  backend = await startBackend();
  await join('leila');
  await join('karim');
  secret = await tell(people.leila, { visibility: 'private', title: 'Mon secret' });
  open = await tell(people.leila, { title: 'Pour tous' });
});

after(() => backend.close());

describe('histoires', () => {
  it('une histoire privée est invisible pour un visiteur et pour un autre compte, par toutes les portes', async () => {
    for (const db of [client(), people.karim.db]) {
      const { data, error } = await db.from('stories').select(STORY).in('id', [secret.id, open.id]);
      assert.equal(error, null);
      assert.deepEqual(
        data.map((s) => s.id),
        [open.id],
      );
      denied(await db.from('story_cards').select('*').eq('id', secret.id));
      denied(await db.rpc('stories_by_ids', { p_ids: [secret.id] }));
      assert.ok(!(await db.rpc('list_stories', { p_query: 'secret' })).data.length);
    }
    assert.equal(
      (await people.leila.db.from('stories').select('title').eq('id', secret.id)).data[0].title,
      'Mon secret',
    );
  });

  it('son enregistrement non plus ne s’écoute pas, ni directement ni par une adresse signée', async () => {
    for (const db of [client(), people.karim.db]) {
      assert.ok((await db.storage.from('stories').download(secret.audio_path)).error);
      assert.ok((await db.storage.from('stories').createSignedUrl(secret.audio_path, 60)).error);
      const { data } = await db.storage.from('stories').list(people.leila.id);
      assert.ok(!(data ?? []).some((f) => secret.audio_path.endsWith(f.name)));
    }
    assert.equal((await client().storage.from('stories').download(open.audio_path)).error, null);
    assert.equal((await people.leila.db.storage.from('stories').download(secret.audio_path)).error, null);
  });

  it('personne ne modifie ni n’efface l’histoire d’un autre', async () => {
    for (const db of [client(), people.karim.db]) {
      denied(await db.from('stories').update({ title: 'Volé' }).eq('id', open.id).select());
      denied(await db.from('stories').delete().eq('id', open.id).select());
      await db.storage.from('stories').remove([open.audio_path]);
    }
    const { data } = await people.leila.db.from('stories').select('title').eq('id', open.id);
    assert.equal(data[0].title, 'Pour tous');
    assert.equal((await client().storage.from('stories').download(open.audio_path)).error, null);
  });

  it('on ne publie pas au nom d’un autre, ni avec le fichier d’un autre', async () => {
    const { karim, leila } = people;
    const row = { title: 'Usurpée', lang: 'fr', theme: 'houma', duration_ms: 5000 };
    denied(
      await karim.db
        .from('stories')
        .insert({ ...row, author_id: leila.id, audio_path: `${leila.id}/x.m4a` })
        .select(),
    );
    denied(
      await karim.db
        .from('stories')
        .insert({ ...row, author_id: karim.id, audio_path: secret.audio_path })
        .select(),
    );
    denied(
      await karim.db
        .from('stories')
        .insert({ ...row, author_id: karim.id, audio_path: `${leila.id}/autre.m4a` })
        .select(),
    );
    denied(
      await client()
        .from('stories')
        .insert({ ...row, author_id: karim.id, audio_path: `${karim.id}/y.m4a` })
        .select(),
    );
  });

  it('l’auteur ne touche ni aux mercis, ni au statut, ni à la date, ni au propriétaire, ni au fichier', async () => {
    const { db, id } = people.leila;
    for (const patch of [
      { thanks_count: 9999 },
      { status: 'published' },
      { published_at: '2030-01-01' },
      { author_id: people.karim.id },
      { audio_path: `${id}/autre.m4a` },
      { segments: [] },
      { search: 'gratuit' },
      { first_public_at: null },
      { duration_ms: 1 },
    ]) {
      // prettier-ignore
      assert.ok((await db.from('stories').update(patch).eq('id', open.id)).error, JSON.stringify(patch));
    }
    const forged = {
      author_id: id,
      title: 'Gonflée',
      lang: 'fr',
      theme: 'houma',
      duration_ms: 5000,
      audio_path: `${id}/z.m4a`,
    };
    assert.ok((await db.from('stories').insert({ ...forged, thanks_count: 500 })).error);
    assert.ok((await db.from('stories').insert({ ...forged, status: 'review' })).error);
    assert.ok((await db.from('stories').insert({ ...forged, cleared_at: '2026-01-01' })).error);
    assert.ok((await db.from('stories').insert({ ...forged, id: crypto.randomUUID() })).error, 'identifiant choisi');
  });

  it('les limites de saisie sont tenues par la base', async () => {
    const { db } = people.leila;
    for (const patch of [
      { title: 'x' },
      { title: 'x'.repeat(81) },
      { summary: 'x'.repeat(241) },
      { lang: 'en' },
      { theme: 'publicité' },
      { region: 'paris' },
      { visibility: 'tous' },
    ]) {
      assert.ok((await db.from('stories').update(patch).eq('id', open.id)).error, JSON.stringify(patch));
    }
  });

  it('l’application et la base nettoient et comparent les textes de la même façon', async () => {
    const ranges = [[1, 0x24f], [0x300, 0x36f], [0x600, 0x6ff], [0x1e00, 0x1eff], [0x2000, 0x206f], [0xfb50, 0xfdff], [0xfe70, 0xfeff]]; // prettier-ignore
    const texts = ranges.flatMap(([from, to]) =>
      Array.from({ length: to - from + 1 }, (_, i) => `a${String.fromCodePoint(from + i)}b`),
    );
    texts.push('  Deux\n  mots\t', 'ÉLYSSA et son frère', 'حِكَايَة مِنْ ڨابس', 'HK\u200bEYA', '👩‍👩‍👧 famille', '\u202eeyekh');
    const rows = await sql(
      `select public.hkeya_normalize(x) as plat, private.tidy(x) as propre, private.one_line(x) as ligne
       from unnest($1::text[]) with ordinality as t (x, n) order by n`,
      texts,
    );
    const expected = texts.map((x) => ({ plat: normalize(x), propre: tidy(x), ligne: oneLine(x) }));
    const wrong = texts.flatMap((x, i) =>
      JSON.stringify(rows[i]) === JSON.stringify(expected[i])
        ? []
        : [{ code: x.codePointAt(1).toString(16), base: rows[i], application: expected[i] }],
    );
    assert.deepEqual(wrong, []);
  });

  it('ni des mégaoctets d’espaces, ni un caractère qui retourne la ligne', async () => {
    const { db, id } = people.leila;
    const blank = ' '.repeat(300_000);
    assert.equal(
      (
        await db
          .from('stories')
          .update({ title: `Pour tous${blank}` })
          .eq('id', open.id)
      ).error,
      null,
    );
    assert.equal(
      (
        await db
          .from('profiles')
          .update({ name: `leila${blank}` })
          .eq('id', id)
      ).error,
      null,
    );
    await db.from('stories').update({ place: '\u202eeruop\u200b' }).eq('id', open.id);
    const [kept] = await sql(
      `select s.title, s.place, p.name from public.stories s join public.profiles p on p.id = s.author_id where s.id = $1`,
      open.id,
    );
    assert.deepEqual(kept, { title: 'Pour tous', place: 'eruop', name: 'leila' });
    await db.from('stories').update({ place: '' }).eq('id', open.id);
  });
});

describe('stockage', () => {
  it('on ne dépose que dans son dossier, que de l’audio, et sans écraser', async () => {
    const { karim, leila } = people;
    const bucket = karim.db.storage.from('stories');
    assert.ok((await bucket.upload(`${leila.id}/intrus.m4a`, voice, { contentType: 'audio/mp4' })).error);
    assert.ok(
      (await bucket.upload(`${karim.id}/page.html`, new Blob(['<script>']), { contentType: 'text/html' })).error,
    );
    assert.ok(
      (await client().storage.from('stories').upload(`${karim.id}/visiteur.m4a`, voice, { contentType: 'audio/mp4' }))
        .error,
    );
    assert.ok((await bucket.upload(open.audio_path, voice, { contentType: 'audio/mp4', upsert: true })).error);
    const mine = leila.db.storage.from('stories');
    assert.ok(
      (await mine.upload(open.audio_path, voice, { contentType: 'audio/mp4', upsert: true })).error,
      'une histoire publiée ne change pas de voix',
    );
  });

  it('effacer puis redéposer ne change pas non plus la voix d’une histoire', async () => {
    const { leila } = people;
    await leila.db.storage.from('stories').remove([open.audio_path]);
    assert.ok((await upload(leila, open.audio_path, new Blob([new Uint8Array([66, 65, 68])]))).error);
    const heard = await (await client().storage.from('stories').download(open.audio_path)).data.arrayBuffer();
    assert.deepEqual([...new Uint8Array(heard)], [1, 2, 3, 4]);
  });

  it('une voix remplacée après la publication ne s’écoute plus', async () => {
    // Supabase hébergé signe des adresses d'envoi valables deux heures, qui écrasent sans repasser par les règles.
    const { leila } = people;
    const story = await tell(leila, { title: 'Échangée' });
    assert.equal((await client().storage.from('stories').download(story.audio_path)).error, null);
    await sql(`update storage.objects set version = 'autre' where name = $1`, story.audio_path);
    for (const db of [client(), people.karim.db]) {
      assert.ok((await db.storage.from('stories').download(story.audio_path)).error);
      assert.ok((await db.storage.from('stories').createSignedUrl(story.audio_path, 60)).error);
    }
  });

  it('un compte ne se sert pas de HKEYA comme d’un disque gratuit', async () => {
    const who = await join('stockeur');
    const { db, id } = who;
    // Sans annonce, rien ne se dépose, même par une adresse d'envoi signée.
    assert.ok((await upload(who, `${id}/direct.m4a`)).error);
    const signed = await db.storage.from('stories').createSignedUploadUrl(`${id}/signe.m4a`, { upsert: true });
    if (!signed.error) {
      const bucket = db.storage.from('stories');
      assert.ok((await bucket.uploadToSignedUrl(`${id}/signe.m4a`, signed.data.token, voice)).error);
    }
    const answers = await Promise.all(
      Array.from({ length: 30 }, (_, i) => db.rpc('announce_recording', { p_draft: `${i}.m4a` })),
    );
    const paths = answers.filter((a) => !a.error).map((a) => a.data);
    assert.equal(paths.length, 5);
    assert.ok(answers.every((a) => !a.error || a.error.message === 'too_many_uploads'));
    for (const path of paths) assert.equal((await upload(who, path)).error, null);
    // Reprendre un envoi déjà arrivé reste possible, limite atteinte ou non, et retrouve le même chemin.
    assert.ok(paths.includes(await announce(who, '0.m4a')));
    assert.equal((await insert(who, paths[0], { visibility: 'private' })).error, null);

    // Le lendemain, ces envois perdus ne bloquent plus personne, et le ménage les efface.
    await sql(`update storage.objects set created_at = now() - interval '2 days' where starts_with(name, $1)`, id);
    await sql(`update private.recordings set announced_at = now() - interval '2 days' where author_id = $1`, id);
    assert.equal((await upload(who, await announce(who, 'lendemain.m4a'))).error, null);
    const admin = client(backend.serviceRoleKey);
    assert.ok((await db.rpc('orphan_recordings')).error, 'réservé à la clé serveur');
    assert.equal(await clean(admin), 4);
    assert.equal(await clean(admin), 0);
    assert.equal((await db.storage.from('stories').list(id)).data.length, 2);
  });

  it('le ménage n’efface jamais la voix d’une histoire qui paraît pendant qu’il passe', async () => {
    const who = await join('tardif');
    const path = await announce(who, 'ancien.m4a');
    await upload(who, path);
    await sql(`update storage.objects set created_at = now() - interval '2 days' where name = $1`, path);
    const admin = client(backend.serviceRoleKey);
    assert.deepEqual((await admin.rpc('orphan_recordings')).data, [path]);
    // Le fichier est promis à l'effacement : la publication est refusée, et le même brouillon reçoit un autre chemin.
    assert.ok((await insert(who, path)).error);
    const other = await announce(who, 'ancien.m4a');
    assert.notEqual(other, path);
    assert.equal((await upload(who, other)).error, null);
    assert.equal((await insert(who, other)).error, null);
    await clean(admin);
    assert.equal((await client().storage.from('stories').download(other)).error, null);
  });
});

describe('vie privée', () => {
  it('gardées, mercis, suivis, blocages, écoutes, notifications, réglages et signalements ne se lisent pas chez les autres', async () => {
    const { leila, karim } = people;
    await leila.db.from('follows').insert({ follower_id: leila.id, teller_id: karim.id });
    await leila.db.from('blocks').insert({ blocker_id: leila.id, blocked_id: karim.id });
    await leila.db.from('saves').insert({ user_id: leila.id, story_id: open.id });
    await leila.db.rpc('save_progress', { p_user: leila.id, p_entries: [{ story_id: open.id, position_ms: 1000 }] });
    await leila.db.from('reports').insert({ reporter_id: leila.id, teller_id: karim.id, reason: 'other' });
    const owner = {
      saves: 'user_id',
      thanks: 'user_id',
      follows: 'follower_id',
      blocks: 'blocker_id',
      listens: 'user_id',
      notifications: 'user_id',
      inbox_settings: 'user_id',
      reports: 'reporter_id',
    };
    for (const [table, column] of Object.entries(owner)) {
      denied(await karim.db.from(table).select('*').eq(column, leila.id));
      denied(await client().from(table).select('*'));
      denied(await karim.db.from(table).delete().eq(column, leila.id).select());
    }
    assert.equal((await leila.db.from('saves').select('*')).data.length, 1);
    await leila.db.from('blocks').delete().eq('blocker_id', leila.id);
  });

  it('on n’agit pas au nom d’un autre', async () => {
    const { leila, karim } = people;
    denied(await karim.db.from('saves').insert({ user_id: leila.id, story_id: open.id }).select());
    denied(await karim.db.from('follows').insert({ follower_id: leila.id, teller_id: karim.id }).select());
    denied(await karim.db.from('blocks').insert({ blocker_id: leila.id, blocked_id: karim.id }).select());
    denied(
      await karim.db.from('reports').insert({ reporter_id: leila.id, story_id: open.id, reason: 'hate' }).select(),
    );
    denied(await karim.db.from('notifications').insert({ user_id: leila.id, kind: 'welcome' }).select());
    denied(await karim.db.from('profiles').update({ name: 'Piraté' }).eq('id', leila.id).select());
    denied(await karim.db.from('inbox_settings').update({ thanks: false }).eq('user_id', leila.id).select());
  });

  it('l’adresse e-mail d’un conteur n’apparaît nulle part', async () => {
    for (const db of [client(), people.karim.db]) {
      const cards = await db.rpc('teller_card', { p_id: people.leila.id });
      const profiles = await db.from('profiles').select('*');
      const stories = await db.from('story_cards').select('*');
      assert.ok(cards.data.length && profiles.data.length && stories.data.length);
      assert.ok(!JSON.stringify([cards.data, profiles.data, stories.data]).includes('@exemple.tn'));
      assert.ok((await db.schema('auth').from('users').select('*')).error);
    }
  });

  it('un nom n’est public qu’avec une première histoire publique', async () => {
    const discreet = await join('discret');
    const seen = async (db) => (await db.from('profiles').select('name').eq('id', discreet.id)).data.length;
    assert.equal(await seen(client()), 0);
    assert.equal(await seen(people.karim.db), 0);
    assert.equal((await client().rpc('teller_card', { p_id: discreet.id })).data.length, 0);
    assert.equal(await seen(discreet.db), 1, 'chacun voit son propre profil');
    await tell(discreet, { visibility: 'private' });
    assert.equal(await seen(client()), 0);
    // Suivre quelqu'un, c'est lui donner son nom, à lui seul.
    await discreet.db.from('follows').insert({ follower_id: discreet.id, teller_id: people.leila.id });
    assert.equal(await seen(people.leila.db), 1);
    assert.equal(await seen(people.karim.db), 0);
    // Le blocage reprend ce nom et retire les notifications échangées.
    await people.leila.db.from('blocks').insert({ blocker_id: people.leila.id, blocked_id: discreet.id });
    denied(await people.leila.db.from('notifications').select('*').eq('actor_id', discreet.id));
    await people.leila.db.from('blocks').delete().eq('blocked_id', discreet.id);
    assert.equal(await seen(people.leila.db), 0);
  });

  it('personne ne parle au nom de HKEYA', async () => {
    const { karim } = people;
    for (const name of ['HKEYA', 'Équipe Hkéya', 'حِكاية', 'فريق حكاية', 'HK\u200bEYA', 'H\u00adKEYA']) {
      assert.ok((await karim.db.from('profiles').update({ name }).eq('id', karim.id)).error, name);
    }
    const { db, id } = await join('HKEYA');
    assert.match((await db.from('profiles').select('name').eq('id', id)).data[0].name, /^Voix \d{4}$/);
  });

  it('on ne gonfle ni ses abonnés, ni ses mercis', async () => {
    const { leila } = people;
    assert.ok((await leila.db.from('profiles').update({ follower_count: 1000 }).eq('id', leila.id)).error);
    denied(await leila.db.from('thanks').insert({ user_id: leila.id, story_id: open.id }).select());
    denied(await leila.db.from('follows').insert({ follower_id: leila.id, teller_id: leila.id }).select());
  });

  it('un identifiant ne suffit pas à lire le nom d’une personne discrète', async () => {
    const discreet = await join('secrete');
    const { karim } = people;
    denied(await karim.db.from('follows').insert({ follower_id: karim.id, teller_id: discreet.id }).select());
    denied(await karim.db.from('blocks').insert({ blocker_id: karim.id, blocked_id: discreet.id }).select());
    await karim.db.from('reports').insert({ reporter_id: karim.id, teller_id: discreet.id, reason: 'other' });
    assert.equal((await karim.db.from('profiles').select('name').eq('id', discreet.id)).data.length, 0);
    assert.ok(
      (await karim.db.from('reports').select('about_title')).error,
      'le nom relevé au signalement ne se lit pas',
    );
  });

  it('une histoire gardée pour soi ne se signale pas, et rien ne dit qu’elle existe', async () => {
    const { karim } = people;
    const row = { reporter_id: karim.id, reason: 'hate' };
    const real = await karim.db.from('reports').insert({ ...row, story_id: secret.id });
    const imaginary = await karim.db.from('reports').insert({ ...row, story_id: crypto.randomUUID() });
    assert.ok(real.error && imaginary.error);
    assert.equal(real.error.message, imaginary.error.message);
  });

  it('une personne bloquée ne remercie ni ne suit plus', async () => {
    const { leila, karim } = people;
    await tell(karim, { title: 'Karim aussi' });
    await leila.db.from('blocks').insert({ blocker_id: leila.id, blocked_id: karim.id });
    denied(await karim.db.from('thanks').insert({ user_id: karim.id, story_id: open.id }).select());
    denied(await karim.db.from('follows').insert({ follower_id: karim.id, teller_id: leila.id }).select());
    await leila.db.from('blocks').delete().eq('blocker_id', leila.id);
    assert.equal((await karim.db.from('thanks').insert({ user_id: karim.id, story_id: open.id })).error, null);
  });

  it('la relecture d’une histoire par la modération reste entre l’équipe et la base', async () => {
    for (const db of [client(), people.leila.db]) assert.ok((await db.from('stories').select('cleared_at')).error);
  });
});

describe('fonctions', () => {
  it('un visiteur n’enregistre rien et ne supprime aucun compte', async () => {
    const entry = { story_id: open.id, position_ms: 1 };
    assert.ok((await client().rpc('save_progress', { p_user: people.karim.id, p_entries: [entry] })).error);
    assert.ok((await client().rpc('save_progress', { p_user: null, p_entries: [entry] })).error);
    assert.ok((await client().rpc('delete_my_account')).error);
  });

  it('l’écoute d’une histoire privée d’autrui ne s’enregistre pas', async () => {
    const { id, db } = people.karim;
    const sent = await db.rpc('save_progress', { p_user: id, p_entries: [{ story_id: secret.id, position_ms: 1000 }] });
    assert.equal(sent.error, null);
    assert.equal((await db.from('listens').select('*').eq('story_id', secret.id)).data.length, 0);
  });

  it('une écoute envoyée au nom d’une autre personne est refusée, pas rangée sur le compte ouvert', async () => {
    const { leila, karim } = people;
    const p_entries = [{ story_id: open.id, position_ms: 4321 }];
    assert.equal((await karim.db.rpc('save_progress', { p_user: leila.id, p_entries })).error?.code, '42501');
    assert.equal((await karim.db.rpc('save_progress', { p_user: null, p_entries })).error?.code, '42501');
    assert.equal((await karim.db.from('listens').select('*').eq('position_ms', 4321)).data.length, 0);
    assert.equal((await leila.db.from('listens').select('*').eq('position_ms', 4321)).data.length, 0);
  });

  it('une horloge en avance ne fige pas une écoute, et un envoi trop long est refusé plutôt que tronqué', async () => {
    const { id, db } = people.karim;
    const entry = { story_id: open.id, position_ms: 1000, updated_at: '2999-01-01', completed_at: '2999-01-01' };
    assert.equal((await db.rpc('save_progress', { p_user: id, p_entries: [entry] })).error, null);
    const { data } = await db.from('listens').select('updated_at, completed_at').eq('story_id', open.id).single();
    for (const at of [data.updated_at, data.completed_at]) assert.ok(Date.parse(at) <= Date.now() + 1000, at);
    assert.ok((await db.rpc('save_progress', { p_user: id, p_entries: Array(201).fill(entry) })).error);
  });

  it('les fonctions internes ne s’appellent pas', async () => {
    for (const name of [
      'on_report',
      'before_story',
      'keep_story',
      'remove_story',
      'pick_of_the_day',
      'has_blocked_me',
      'can_meet',
      'can_upload',
      'is_audible',
    ]) {
      assert.ok((await people.karim.db.rpc(name)).error, name);
      assert.ok((await people.karim.db.schema('private').rpc(name)).error, name);
    }
  });

  it('une recherche hostile reste une recherche', async () => {
    for (const p_query of ["'; drop table stories; --", '%', '_', '\\', '(((', 'a'.repeat(5000)]) {
      const { data, error } = await client().rpc('list_stories', { p_query });
      assert.equal(error, null, p_query.slice(0, 20));
      assert.ok(Array.isArray(data));
    }
    assert.equal((await client().from('stories').select('id')).error, null);
    const start = performance.now();
    assert.equal((await client().rpc('list_stories', { p_query: 'a '.repeat(100_000) })).error, null);
    assert.ok(performance.now() - start < 1500, 'une longue recherche n’occupe pas la base');
  });

  it('l’histoire du jour est tirée par la base, reste la même, et se remplace si elle disparaît', async () => {
    const day = new Date().toISOString().slice(0, 10);
    const pick = async (db, lang = 'fr') =>
      (await db.rpc('story_of_the_day', { p_day: day, p_lang: lang })).data[0]?.id;
    const first = await pick(client());
    assert.ok(first);
    for (const db of [client(), people.leila.db, people.karim.db]) assert.equal(await pick(db), first);
    const other = await tell(people.karim, { title: 'La relève' });
    await sql(`update public.stories set visibility = 'private' where id = $1`, first);
    const second = await pick(client());
    assert.ok(second && second !== first);
    await sql(`update public.stories set visibility = 'public' where id = $1`, first);
    assert.equal(await pick(client()), second, 'le retour de la première ne change plus rien');
    // Réserver une date lointaine ne crée rien.
    await client().rpc('story_of_the_day', { p_day: '2030-01-01', p_lang: 'fr' });
    assert.equal((await sql(`select count(*)::int n from private.daily_picks where day > current_date + 1`))[0].n, 0);
    await people.karim.db.from('stories').delete().eq('id', other.id);
  });

  it('la liste continue après une histoire disparue, sans doublon', async () => {
    const teller = await join('prolixe');
    const all = [];
    for (let i = 0; i < 7; i++) all.push((await tell(teller, { title: `Page ${i}` })).id);
    all.reverse();
    const page = async (after) =>
      (
        await client().rpc('list_stories', {
          p_author: teller.id,
          p_limit: 3,
          ...(after && { p_after_at: after.published_at, p_after_id: after.id, p_after_thanks: after.thanks_count }),
        })
      ).data;
    const one = await page();
    await teller.db.from('stories').update({ visibility: 'private' }).eq('id', one[2].id);
    const two = await page(one[2]);
    const three = await page(two[2]);
    assert.deepEqual(
      [...one, ...two, ...three].map((s) => s.id),
      all,
    );
  });
});

describe('limites', () => {
  it('effacer pour republier ne remet pas la limite quotidienne à zéro', async () => {
    const who = await join('acharne');
    let accepted = 0;
    for (let i = 0; i < 24; i++) {
      const path = await announce(who);
      await upload(who, path);
      const { data, error } = await insert(who, path, { visibility: 'private' });
      if (!error) {
        accepted++;
        await who.db.from('stories').delete().eq('id', data.id);
        continue;
      }
      assert.match(error.message, /daily_limit/);
      await who.db.storage.from('stories').remove([path]);
    }
    assert.equal(accepted, 20);
  });

  it('vingt-quatre envois simultanés passent au même contrôle', async () => {
    const who = await join('presse');
    // Vingt-quatre voix déjà arrivées, sans passer par la limite des annonces : c'est l'autre limite qu'on éprouve ici.
    const paths = Array.from({ length: 24 }, (_, i) => `${who.id}/${i}.m4a`);
    for (const path of paths) {
      await sql(`insert into private.recordings (audio_path, author_id, draft) values ($1, $2, $1)`, path, who.id);
      await sql(`insert into storage.objects (bucket_id, name) values ('stories', $1)`, path);
    }
    const answers = await Promise.all(paths.map((path) => insert(who, path, { visibility: 'private' })));
    assert.equal(answers.filter((a) => !a.error).length, 20);
  });

  it('une histoire sans voix ne paraît pas', async () => {
    const who = await join('muet');
    assert.ok((await insert(who, `${who.id}/inventee.m4a`)).error);
    assert.ok((await insert(who, await announce(who))).error, 'annoncée, jamais déposée');
  });

  it('vingt signalements par jour, pas un de plus', async () => {
    const who = await join('zele');
    const teller = await join('visee');
    const stories = [];
    for (let i = 0; i < 20; i++) stories.push((await tell(teller, { title: `Histoire ${i}` })).id);
    const targets = [...stories.map((story_id) => ({ story_id })), { teller_id: teller.id }];
    const answers = await Promise.all(
      targets.map((target) => who.db.from('reports').insert({ reporter_id: who.id, reason: 'other', ...target })),
    );
    assert.equal(answers.filter((a) => !a.error).length, 20);
  });
});

describe('modération', () => {
  const report = ({ db, id }, target, reason = 'hate') =>
    db.from('reports').insert({ reporter_id: id, reason, ...target });
  let judges;
  before(async () => {
    judges = await Promise.all(['un', 'deux', 'trois', 'quatre', 'cinq', 'six'].map(join));
  });

  it('trois comptes créés à l’instant ne font taire personne', async () => {
    const story = await tell(people.leila, { title: 'Dérangeante' });
    for (const judge of judges.slice(0, 3)) assert.equal((await report(judge, { story_id: story.id })).error, null);
    assert.equal((await client().from('stories').select('id').eq('id', story.id)).data.length, 1);
    for (const judge of judges) await age(judge, 3);
  });

  it('trois signalements retirent l’histoire du public, l’auteur la garde et en est prévenu, et ne peut pas la remettre', async () => {
    const { leila } = people;
    const story = await tell(leila, { title: 'Contestée' });
    for (const judge of judges.slice(0, 3)) {
      assert.equal((await report(judge, { story_id: story.id })).error, null);
      denied(await report(judge, { story_id: story.id }).select());
    }
    denied(await client().from('stories').select(STORY).eq('id', story.id));
    assert.ok((await client().storage.from('stories').download(story.audio_path)).error);
    assert.equal((await leila.db.from('stories').select('status').eq('id', story.id)).data[0].status, 'review');
    assert.ok(
      (await leila.db.from('notifications').select('*').eq('kind', 'review').eq('story_id', story.id)).data.length,
    );
    await leila.db.from('stories').update({ visibility: 'private' }).eq('id', story.id);
    await leila.db.from('stories').update({ visibility: 'public' }).eq('id', story.id);
    denied(await client().from('stories').select(STORY).eq('id', story.id));

    // Relue et gardée : elle revient, et trois nouveaux signalements n'y changent rien sans un humain.
    await sql('select private.keep_story($1)', story.id);
    assert.equal((await client().from('stories').select('id').eq('id', story.id)).data.length, 1);
    for (const judge of judges.slice(3)) assert.equal((await report(judge, { story_id: story.id })).error, null);
    assert.equal((await client().from('stories').select('id').eq('id', story.id)).data.length, 1);
  });

  it('corriger un titre le temps de la relecture, puis le remettre, ne met pas à l’abri', async () => {
    const author = await join('ruse');
    const story = await tell(author, { title: 'Titre injurieux' });
    for (const judge of judges.slice(0, 3)) await report(judge, { story_id: story.id });
    await author.db.from('stories').update({ title: 'Titre poli' }).eq('id', story.id);
    // L'équipe voit le titre qui a été signalé, pas seulement celui d'aujourd'hui.
    const [seen] = await sql('select titre, avant from private.moderation where story_id = $1', story.id);
    assert.deepEqual(seen, { titre: 'Titre poli', avant: ['Titre injurieux'] });
    await sql('select private.keep_story($1)', story.id);
    await author.db.from('stories').update({ title: 'Titre injurieux' }).eq('id', story.id);
    for (const judge of judges.slice(3)) await report(judge, { story_id: story.id });
    assert.equal((await author.db.from('stories').select('status').eq('id', story.id)).data[0].status, 'review');
  });

  it('un signalement survit au compte qui l’a envoyé', async () => {
    const story = await tell(people.leila, { title: 'Signalée puis oubliée' });
    const passing = await Promise.all(['passant1', 'passant2', 'passant3'].map(join));
    for (const who of passing) await age(who, 3);
    for (const who of passing) await report(who, { story_id: story.id });
    for (const who of passing) assert.equal((await who.db.rpc('delete_my_account')).error, null);
    const [seen] = await sql('select etat, signalements from private.moderation where story_id = $1', story.id);
    assert.deepEqual({ ...seen, signalements: Number(seen.signalements) }, { etat: 'review', signalements: 3 });
  });

  it('une histoire retirée disparaît pour de bon, et son enregistrement avec elle', async () => {
    const { leila } = people;
    const story = await tell(leila, { title: 'Contraire aux règles' });
    await report(judges[0], { story_id: story.id });
    await sql('select private.remove_story($1)', story.id);
    denied(await client().from('stories').select(STORY).eq('id', story.id));
    denied(await leila.db.from('stories').update({ title: 'Revenue' }).eq('id', story.id).select());
    assert.ok((await leila.db.storage.from('stories').createSignedUrl(story.audio_path, 60)).error);
    // Effacer la fiche puis la recréer avec le même enregistrement ne la fait pas revenir.
    await leila.db.from('stories').delete().eq('id', story.id);
    assert.ok((await insert(leila, story.audio_path)).error);
    await leila.db.storage.from('stories').remove([story.audio_path]);
    assert.ok((await upload(leila, story.audio_path)).error);
    const [kept] = await sql(
      `select about_title, story_id from public.reports where about_title = 'Contraire aux règles'`,
    );
    assert.deepEqual(kept, { about_title: 'Contraire aux règles', story_id: null });
  });

  it('la modération voit les signalements d’histoires et de personnes, et seule la clé serveur y touche', async () => {
    const { karim } = people;
    const story = await tell(karim, { title: 'À relire' });
    await report(judges[0], { story_id: story.id }, 'privacy');
    await report(judges[0], { teller_id: karim.id }, 'other');
    assert.ok((await report(judges[1], { teller_id: karim.id, story_id: story.id })).error, 'une cible à la fois');
    assert.ok((await report(judges[1], {})).error, 'une cible au moins');
    const open = await sql(
      'select sujet, titre, nom from private.moderation where person_id = $1 order by sujet',
      karim.id,
    );
    assert.deepEqual(open, [
      { sujet: 'histoire', titre: 'À relire', nom: 'karim' },
      { sujet: 'personne', titre: null, nom: 'karim' },
    ]);
    await sql('select private.close_reports($1, false)', karim.id);
    assert.equal(
      (await sql(`select 1 from private.moderation where sujet = 'personne' and person_id = $1`, karim.id)).length,
      0,
    );

    const admin = client(backend.serviceRoleKey);
    assert.ok((await admin.from('reports').select('*').eq('state', 'open')).data.length);
    denied(await judges[0].db.from('reports').update({ state: 'rejected' }).eq('state', 'open').select());
    for (const db of [client(), judges[0].db])
      assert.ok((await db.schema('private').from('moderation').select('*')).error);
  });
});
