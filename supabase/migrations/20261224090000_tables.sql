-- HKEYA, schéma initial.
-- Règle générale : chaque table est fermée par défaut (RLS), et les colonnes sensibles ne sont pas modifiables par l'application.

-- Ce qui sert aux règles et à la modération, hors de portée de l'interface publique.
create schema private;

-- Recherche -----------------------------------------------------------------------------------------------------------

-- Mêmes règles que src/lib/search.ts : accents, voyelles arabes et variantes d'une lettre (« ڨابس » trouve « قابس »).
-- Les caractères invisibles partent d'abord : glissés dans un nom réservé, ils le feraient passer pour un autre.
create function public.hkeya_normalize(input text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select pg_catalog.btrim(pg_catalog.regexp_replace(
    pg_catalog.replace(pg_catalog.replace(
      pg_catalog.translate(
        pg_catalog.regexp_replace(
          normalize(pg_catalog.regexp_replace(normalize(pg_catalog.lower(
            pg_catalog.regexp_replace(input, '[\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]', '', 'g')), NFD), '[\u0300-\u036f]', '', 'g'), NFC),
          '[\u064b-\u065f\u0670\u0640]', '', 'g'),
        'أإآٱىئؤةڨڤپچ', 'ااااييوهقفبج'),
      'œ', 'oe'), 'æ', 'ae'),
    '[^0-9a-z\u0621-\u064a\u066e-\u06d3]+', ' ', 'g'))
$$;

-- Textes écrits par les gens : sans caractère invisible (certains retournent la ligne entière) ni blancs aux bords.
-- Mêmes règles que src/lib/clean.ts. Les liants U+200C et U+200D restent : des émojis en ont besoin.
create function private.tidy(input text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select pg_catalog.btrim(pg_catalog.regexp_replace(input,
    '[\u0001-\u0008\u000b-\u001f\u007f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]', '', 'g'), E' \n\t')
$$;
create function private.one_line(input text) returns text
language sql immutable parallel safe set search_path = ''
as $$ select private.tidy(pg_catalog.regexp_replace(input, '[ \t\n\r\f\v]+', ' ', 'g')) $$;

-- Référentiels --------------------------------------------------------------------------------------------------------

create table public.themes (
  code text primary key,
  names text not null -- noms dans toutes les langues, pour la recherche
);

create table public.regions (
  code text primary key,
  names text not null
);

-- Personnes -----------------------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- La longueur se mesure sur ce qui est gardé : mesurée sans les blancs, elle laisserait passer des mégaoctets d'espaces.
  name text not null check (char_length(name) <= 40 and char_length(btrim(name)) >= 2),
  constraint name_not_ours check (public.hkeya_normalize(name) !~ '(^| )(hkeya|حكايه)( |$)'), -- personne ne parle au nom de l'application
  bio text not null default '' check (char_length(bio) <= 160),
  region text references public.regions (code),
  door_seed bigint not null default floor(random() * 4294967296)::bigint check (door_seed between 0 and 4294967295),
  follower_count integer not null default 0 check (follower_count >= 0),
  created_at timestamptz not null default now()
);

create table public.inbox_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  new_stories boolean not null default true,
  thanks boolean not null default true,
  follows boolean not null default true
);

-- Histoires -----------------------------------------------------------------------------------------------------------

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) <= 80 and char_length(btrim(title)) >= 2),
  summary text not null default '' check (char_length(summary) <= 240),
  lang text not null check (lang in ('tn', 'ar', 'fr')),
  theme text not null references public.themes (code),
  region text references public.regions (code),
  place text not null default '' check (char_length(place) <= 40),
  duration_ms integer not null check (duration_ms between 3000 and 620000),
  audio_path text not null unique check (char_length(audio_path) <= 120),
  segments jsonb, -- texte synchronisé [{ "s": début, "e": fin, "t": phrase }], rempli par la modération ou une transcription
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  status text not null default 'published' check (status in ('published', 'review', 'removed')),
  tile_seed bigint not null default floor(random() * 4294967296)::bigint check (tile_seed between 0 and 4294967295),
  thanks_count integer not null default 0 check (thanks_count >= 0),
  search text not null default '',
  published_at timestamptz not null default now(),
  first_public_at timestamptz, -- une histoire gardée pour soi, puis publiée, paraît à la date où elle devient publique
  cleared_at timestamptz, -- relue et gardée par la modération : des signalements ne suffisent plus à la retirer
  updated_at timestamptz not null default now(),
  constraint audio_in_own_folder check (starts_with(audio_path, author_id::text || '/'))
);

create index stories_recent on public.stories (published_at desc, id desc) where visibility = 'public' and status = 'published';
create index stories_thanked on public.stories (thanks_count desc, published_at desc, id desc) where visibility = 'public' and status = 'published';
create index stories_author on public.stories (author_id, published_at desc);
create index stories_theme on public.stories (theme);
create index stories_region on public.stories (region);

-- Gestes --------------------------------------------------------------------------------------------------------------

create table public.saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);
create index saves_story on public.saves (story_id);

create table public.thanks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);
create index thanks_story on public.thanks (story_id);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  teller_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, teller_id),
  check (follower_id <> teller_id)
);
create index follows_teller on public.follows (teller_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

-- Le mur : une ligne terminée = un carreau posé.
create table public.listens (
  user_id uuid not null references public.profiles (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  position_ms integer not null default 0 check (position_ms >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, story_id)
);
create index listens_story on public.listens (story_id);

-- Notifications et signalements ----------------------------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('welcome', 'new_story', 'thanks', 'follow', 'review')),
  actor_id uuid references public.profiles (id) on delete cascade,
  story_id uuid references public.stories (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique nulls not distinct (user_id, kind, actor_id, story_id)
);
create index notifications_user on public.notifications (user_id, created_at desc);
create index notifications_actor on public.notifications (actor_id);
create index notifications_story on public.notifications (story_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  -- Le compte qui signale peut disparaître, le signalement reste : la modération doit savoir pourquoi une histoire attend.
  reporter_id uuid references public.profiles (id) on delete set null,
  -- Effacer une histoire n'efface pas les signalements qu'elle a reçus : ils gardent son auteur et son titre.
  story_id uuid references public.stories (id) on delete set null,
  teller_id uuid references public.profiles (id) on delete cascade,
  about_id uuid not null references public.profiles (id) on delete cascade, -- la personne concernée, remplie par la base
  about_title text, -- le titre de l'histoire, ou le nom de la personne, au moment du signalement
  reason text not null check (reason in ('hate', 'privacy', 'copyright', 'false', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  state text not null default 'open' check (state in ('open', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);
create unique index reports_story_once on public.reports (reporter_id, story_id) where story_id is not null;
create unique index reports_teller_once on public.reports (reporter_id, teller_id) where teller_id is not null;
create index reports_story on public.reports (story_id) where state = 'open';
create index reports_about on public.reports (about_id) where state = 'open';

-- Mémoire de la base ----------------------------------------------------------------------------------------------------

-- Journal des enregistrements. Un envoi s'annonce avant de partir, et un enregistrement ne se publie qu'une fois.
-- Il survit aux histoires effacées : effacer pour republier ne remet pas la limite quotidienne à zéro.
create table private.recordings (
  audio_path text primary key check (char_length(audio_path) <= 120),
  author_id uuid not null references public.profiles (id) on delete cascade,
  draft text not null, -- le brouillon d'origine : le même, renvoyé, retrouve son chemin
  announced_at timestamptz not null default now(),
  published_at timestamptz,
  version text, -- version du fichier à la publication : remplacé ensuite, il ne s'écoute plus
  condemned_at timestamptz -- promis à l'effacement par le ménage : aucune histoire ne peut plus s'en servir
);
create index recordings_author on private.recordings (author_id, announced_at desc);

-- L'histoire du jour, tirée au sort par la base une fois par jour et par langue. Personne ne peut la calculer d'avance.
create table private.daily_picks (
  day date,
  lang text,
  story_id uuid not null references public.stories (id) on delete cascade,
  primary key (day, lang)
);
