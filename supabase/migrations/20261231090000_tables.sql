-- HKEYA, schéma de la version 2 : lieux, carnet, sorties, propositions.
-- Règle générale : chaque table est fermée par défaut (RLS), et rien n'est lisible par quelqu'un d'autre que son propriétaire.

-- Ce qui sert aux règles, hors de portée de l'interface publique.
create schema private;

-- Textes --------------------------------------------------------------------------------------------------------------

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

-- Lieux ---------------------------------------------------------------------------------------------------------------

-- Les textes et les images d'un lieu vivent dans l'application, pour s'ouvrir sans réseau. La base n'en garde que l'identifiant,
-- le gouvernorat et le nom : de quoi vérifier qu'un carnet ou une sortie parle d'un lieu qui existe.
create table public.places (
  id text primary key check (id ~ '^[a-z][a-z-]{1,40}$'),
  region text not null,
  name text not null
);

create domain public.region as text check (value in (
  'tunis', 'ariana', 'benarous', 'manouba', 'bizerte', 'nabeul', 'zaghouan', 'beja', 'jendouba', 'kef', 'siliana', 'sousse',
  'monastir', 'mahdia', 'kairouan', 'kasserine', 'sidibouzid', 'sfax', 'gafsa', 'tozeur', 'kebili', 'gabes', 'medenine', 'tataouine'
));
create domain public.kind as text check (value in ('sea', 'village', 'heritage', 'nature', 'desert', 'craft'));
alter table public.places alter column region type public.region;

-- Personnes -----------------------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- La longueur se mesure sur ce qui est gardé : mesurée sans les blancs, elle laisserait passer des mégaoctets d'espaces.
  name text not null check (char_length(name) <= 40 and char_length(btrim(name)) >= 2),
  constraint name_not_ours check (public.hkeya_normalize(name) !~ '(^| )(hkeya|حكايه)( |$)'), -- personne ne parle au nom de l'application
  created_at timestamptz not null default now()
);

-- Carnet --------------------------------------------------------------------------------------------------------------

create table public.saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  place_id text not null references public.places (id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, place_id)
);
create index saves_place on public.saves (place_id);

create table public.visits (
  user_id uuid not null references public.profiles (id) on delete cascade,
  place_id text not null references public.places (id) on delete cascade,
  day date not null check (day between '1950-01-01' and '2100-01-01'),
  note text not null default '' check (char_length(note) <= 600),
  primary key (user_id, place_id)
);
create index visits_place on public.visits (place_id);

-- Sorties -------------------------------------------------------------------------------------------------------------

create table public.outings (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Vide : la sortie porte le nom de son premier lieu, dans la langue de l'application.
  title text not null default '' check (char_length(title) <= 60),
  day date not null check (day between '2020-01-01' and '2100-01-01'),
  starts_at time not null,
  from_region public.region not null,
  note text not null default '' check (char_length(note) <= 600),
  updated_at timestamptz not null default now()
);
create index outings_user on public.outings (user_id, day);

create table public.outing_stops (
  outing_id uuid not null references public.outings (id) on delete cascade,
  position smallint not null check (position between 1 and 8),
  id text not null check (char_length(id) between 1 and 40),
  -- Un lieu, ou une pause que la personne nomme.
  place_id text references public.places (id) on delete cascade,
  label text not null default '' check (char_length(label) <= 60),
  minutes smallint not null check (minutes between 5 and 1440),
  primary key (outing_id, position),
  check (place_id is not null or label <> '')
);
create index outing_stops_place on public.outing_stops (place_id);

create table public.outing_people (
  outing_id uuid not null references public.outings (id) on delete cascade,
  position smallint not null check (position between 1 and 20),
  name text not null check (char_length(name) between 1 and 40),
  primary key (outing_id, position)
);

create table public.outing_pack (
  outing_id uuid not null references public.outings (id) on delete cascade,
  position smallint not null check (position between 1 and 40),
  id text not null check (char_length(id) between 1 and 40),
  text text not null check (char_length(text) between 1 and 60),
  done boolean not null default false,
  primary key (outing_id, position)
);

-- Propositions --------------------------------------------------------------------------------------------------------

create table public.suggestions (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  region public.region not null,
  kind public.kind not null,
  text text not null check (char_length(text) between 20 and 600),
  status text not null default 'received' check (status in ('received', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);
create index suggestions_user on public.suggestions (user_id, created_at desc);
create index suggestions_waiting on public.suggestions (created_at) where status = 'received';

-- Journal des envois. Il survit aux propositions retirées : retirer pour renvoyer ne remet pas la limite du jour à zéro.
create table private.sent_suggestions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  sent_at timestamptz not null default now()
);
create index sent_suggestions_user on private.sent_suggestions (user_id, sent_at);
