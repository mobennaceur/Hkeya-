-- Requêtes de l'application. Toutes en « security invoker » : elles voient exactement ce que la personne a le droit de voir.

create view public.story_cards with (security_invoker = true) as
select
  s.id, s.title, s.summary, s.lang, s.theme, s.region, s.place, s.duration_ms, s.audio_path, s.segments, s.visibility, s.status,
  s.tile_seed, s.thanks_count, s.published_at, s.search,
  s.author_id, p.name as author_name, p.door_seed as author_door, p.region as author_region
from public.stories s
join public.profiles p on p.id = s.author_id;

revoke all on public.story_cards from anon, authenticated;
grant select on public.story_cards to anon, authenticated;

-- Une histoire est proposée si son conteur n'est pas bloqué et si la personne ne l'a pas signalée.
-- En plpgsql : un visiteur sans compte n'a aucun droit sur ces deux tables, la seconde requête ne doit pas être préparée pour lui.
create function public.is_offered(story uuid, author uuid) returns boolean
language plpgsql stable security invoker set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or me = author then return true; end if;
  return not exists (select 1 from public.blocks b where b.blocker_id = me and b.blocked_id = author)
     and not exists (select 1 from public.reports r where r.reporter_id = me and r.story_id = story);
end $$;

-- Deux tris, deux requêtes : écrites ainsi, chacune suit son index et s'arrête à la page demandée, quel que soit le nombre d'histoires.
-- Le repère de page porte les valeurs de tri de la dernière ligne vue : il reste juste même si cette histoire disparaît entre-temps.
create function public.list_stories(
  p_query text default null,
  p_theme text default null,
  p_region text default null,
  p_langs text[] default null,
  p_min_ms integer default null,
  p_max_ms integer default null,
  p_author uuid default null,
  p_sort text default 'recent',
  p_after_thanks integer default null,
  p_after_at timestamptz default null,
  p_after_id uuid default null,
  p_limit integer default 12
) returns setof public.story_cards
language plpgsql stable security invoker set search_path = '' set plan_cache_mode = force_custom_plan
as $$
declare
  me uuid := (select auth.uid());
  -- Cent caractères et huit mots : une recherche ne doit pas pouvoir occuper la base.
  words text[] := (
    select array_agg('%' || w || '%')
    from (select w from regexp_split_to_table(public.hkeya_normalize(left(coalesce(p_query, ''), 100)), ' ') w where w <> '' limit 8) x);
  no_tellers uuid[] := '{}';
  no_stories uuid[] := '{}';
  size integer := least(greatest(coalesce(p_limit, 12), 1), 50);
begin
  if me is not null then
    no_tellers := coalesce((select array_agg(b.blocked_id) from public.blocks b where b.blocker_id = me), '{}');
    no_stories := coalesce((select array_agg(r.story_id) from public.reports r where r.reporter_id = me and r.story_id is not null), '{}');
  end if;
  if p_sort = 'thanked' then
    return query
      select v.* from public.story_cards v
      where v.visibility = 'public' and v.status = 'published'
        and v.author_id <> all (no_tellers) and (v.id <> all (no_stories) or v.author_id = me)
        and (p_theme is null or v.theme = p_theme) and (p_region is null or v.region = p_region)
        and (p_langs is null or v.lang = any (p_langs)) and (p_author is null or v.author_id = p_author)
        and (p_min_ms is null or v.duration_ms >= p_min_ms) and (p_max_ms is null or v.duration_ms <= p_max_ms)
        and (words is null or v.search like all (words))
        and (p_after_id is null or (v.thanks_count, v.published_at, v.id) < (p_after_thanks, p_after_at, p_after_id))
      order by v.thanks_count desc, v.published_at desc, v.id desc limit size;
  else
    return query
      select v.* from public.story_cards v
      where v.visibility = 'public' and v.status = 'published'
        and v.author_id <> all (no_tellers) and (v.id <> all (no_stories) or v.author_id = me)
        and (p_theme is null or v.theme = p_theme) and (p_region is null or v.region = p_region)
        and (p_langs is null or v.lang = any (p_langs)) and (p_author is null or v.author_id = p_author)
        and (p_min_ms is null or v.duration_ms >= p_min_ms) and (p_max_ms is null or v.duration_ms <= p_max_ms)
        and (words is null or v.search like all (words))
        and (p_after_id is null or (v.published_at, v.id) < (p_after_at, p_after_id))
      order by v.published_at desc, v.id desc limit size;
  end if;
end $$;

create function public.stories_by_ids(p_ids uuid[]) returns setof public.story_cards
language sql stable security invoker set search_path = ''
as $$
  select v.* from public.story_cards v where v.id = any (p_ids[1:500]) and v.status <> 'removed' and public.is_offered(v.id, v.author_id)
$$;

-- L'histoire du jour : tirée une fois, la même pour tout le monde. Si elle disparaît dans la journée, la base en tire une autre.
create function private.pick_of_the_day(wanted_day date, wanted_lang text) returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  picked uuid;
begin
  -- Un jour d'écart couvre tous les fuseaux horaires ; au-delà, personne ne peut réserver une date.
  if wanted_day is null or abs(wanted_day - current_date) > 1 then wanted_day := current_date; end if;
  if wanted_lang is null or wanted_lang not in ('tn', 'ar', 'fr') then wanted_lang := 'tn'; end if;

  select d.story_id into picked from private.daily_picks d join public.stories s on s.id = d.story_id
  where d.day = wanted_day and d.lang = wanted_lang and s.visibility = 'public' and s.status = 'published';
  if picked is not null then return picked; end if;

  select r.id into picked from (
    select s.id, s.lang from public.stories s where s.visibility = 'public' and s.status = 'published' order by s.published_at desc limit 200) r
  order by (r.lang = wanted_lang) desc, random() limit 1;
  if picked is null then return null; end if;

  delete from private.daily_picks d where d.day < current_date - 7;
  -- Deux premières visites au même instant : la première tirée l'emporte, sauf si son histoire n'est plus publique.
  insert into private.daily_picks as d (day, lang, story_id) values (wanted_day, wanted_lang, picked)
  on conflict (day, lang) do update set story_id = case
    when exists (select 1 from public.stories s where s.id = d.story_id and s.visibility = 'public' and s.status = 'published')
    then d.story_id else excluded.story_id end
  returning d.story_id into picked;
  return picked;
end $$;
revoke execute on function private.pick_of_the_day(date, text) from public;
grant execute on function private.pick_of_the_day(date, text) to anon, authenticated;

create function public.story_of_the_day(p_day date, p_lang text) returns setof public.story_cards
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  picked uuid := private.pick_of_the_day(p_day, p_lang);
begin
  return query select v.* from public.story_cards v where v.id = picked and public.is_offered(v.id, v.author_id);
  -- Son conteur est bloqué ou l'histoire signalée par cette personne : la plus récente prend sa place, pour elle seule.
  if not found then
    return query select l.* from public.list_stories(p_langs => array[p_lang], p_limit => 1) l;
  end if;
end $$;

create function public.teller_card(p_id uuid)
returns table (id uuid, name text, bio text, region text, door_seed bigint, follower_count integer, story_count bigint)
language sql stable security invoker set search_path = ''
as $$
  select p.id, p.name, p.bio, p.region, p.door_seed, p.follower_count,
    (select count(*) from public.stories s where s.author_id = p.id and s.visibility = 'public' and s.status = 'published')
  from public.profiles p where p.id = p_id
$$;

-- Avancement d'écoute. Une histoire terminée le reste, même réécoutée depuis le début.
-- « p_user » dit de qui sont ces écoutes : envoyées tard, elles ne doivent pas arriver sur le compte ouvert entre-temps sur le même téléphone.
create function public.save_progress(p_user uuid, p_entries jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if p_user is distinct from me then raise exception 'not_yours' using errcode = '42501'; end if;
  -- En garder une partie sans le dire ferait perdre des carreaux : l'application envoie par lots, un lot trop grand est refusé.
  if jsonb_array_length(p_entries) > 200 then raise exception 'too_many_entries' using errcode = '22023'; end if;
  insert into public.listens as l (user_id, story_id, position_ms, completed_at, updated_at)
  -- L'heure vient du téléphone. En avance, elle est ramenée à maintenant : sinon plus rien ne la dépasserait.
  select me, s.id, greatest(0, least(e.position_ms, s.duration_ms)),
    case when e.completed_at is not null then least(e.completed_at, now()) end, -- « least » ignore les valeurs nulles : tout serait fini
    least(coalesce(e.updated_at, now()), now())
  from jsonb_to_recordset(p_entries) as e (story_id uuid, position_ms integer, completed_at timestamptz, updated_at timestamptz)
  join public.stories s on s.id = e.story_id and ((s.visibility = 'public' and s.status = 'published') or s.author_id = me)
  on conflict (user_id, story_id) do update
    -- Une écoute hors connexion peut arriver après une plus récente, faite sur un autre appareil : la plus récente gagne.
    set position_ms = case when excluded.updated_at >= l.updated_at then excluded.position_ms else l.position_ms end,
        completed_at = coalesce(l.completed_at, excluded.completed_at),
        updated_at = greatest(l.updated_at, excluded.updated_at);
end $$;

-- Annonce un envoi et rend le chemin où déposer la voix. Le même brouillon, renvoyé, retrouve le sien.
-- C'est l'annonce qui se compte, pas le fichier : Supabase sait signer une adresse d'envoi valable deux heures, sans autre contrôle ensuite.
create function public.announce_recording(p_draft text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  path text;
begin
  if me is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if p_draft is null or p_draft !~ '^[A-Za-z0-9_-]{1,64}\.[a-z0-9]{2,5}$' then raise exception 'bad_name' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  select r.audio_path into path from private.recordings r
  where r.author_id = me and r.draft = p_draft and r.condemned_at is null
    and (r.published_at is null or exists (select 1 from public.stories s where s.audio_path = r.audio_path))
  order by r.announced_at desc limit 1;
  if path is not null then return path; end if;
  -- Quelques envois interrompus dans la journée sont tolérés, un stockage gratuit ne l'est pas.
  if (select count(*) from private.recordings r
      where r.author_id = me and r.published_at is null and r.announced_at > now() - interval '1 day') >= 5 then
    raise exception 'too_many_uploads' using errcode = 'P0001';
  end if;
  insert into private.recordings (audio_path, author_id, draft)
  values (me::text || '/' || gen_random_uuid()::text || substring(p_draft from '\.[a-z0-9]+$'), me, p_draft)
  returning audio_path into path;
  return path;
end $$;

-- Suppression du compte par la personne elle-même (exigée par l'App Store et Google Play). Tout le reste suit en cascade.
-- L'application efface d'abord les histoires, puis leurs fichiers. Ce qu'une coupure laisserait derrière elle part avec le ménage quotidien.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'auth_required' using errcode = '42501'; end if;
  delete from auth.users where id = (select auth.uid());
end $$;

-- Ménage quotidien (tools/backend/clean.mjs) : enregistrements sans histoire depuis un jour, et ceux des histoires retirées.
-- Les chemins rendus sont condamnés aussitôt : une publication qui arriverait entre cette liste et l'effacement n'aurait plus de voix.
create function public.orphan_recordings(p_limit integer default 100) returns setof text
language sql volatile security definer set search_path = ''
as $$
  with lost as materialized (
    select o.name, r.audio_path, r.published_at
    from storage.objects o
    left join public.stories s on s.audio_path = o.name
    left join private.recordings r on r.audio_path = o.name
    where o.bucket_id = 'stories' and ((s.id is null and o.created_at < now() - interval '1 day') or s.status = 'removed')
    order by o.created_at limit least(greatest(p_limit, 1), 1000)
  ), condemned as (
    -- Une publication en cours tient la ligne : elle passe d'abord, la date change, et son enregistrement est épargné.
    update private.recordings r set condemned_at = now() from lost
    where r.audio_path = lost.audio_path and r.published_at is not distinct from lost.published_at
    returning r.audio_path
  )
  select audio_path from condemned
  union all
  select name from lost where audio_path is null -- le compte n'existe plus, son journal non plus
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.hkeya_normalize(text), public.is_offered(uuid, uuid), public.stories_by_ids(uuid[]),
  public.story_of_the_day(date, text), public.teller_card(uuid),
  public.list_stories(text, text, text, text[], integer, integer, uuid, text, integer, timestamptz, uuid, integer) to anon, authenticated;
grant execute on function public.save_progress(uuid, jsonb), public.announce_recording(text), public.delete_my_account() to authenticated;
-- La recherche normalisée sert aussi à une contrainte de « profiles » : sans elle, la clé serveur ne pourrait plus corriger un nom.
grant execute on function public.orphan_recordings(integer), public.hkeya_normalize(text) to service_role;
