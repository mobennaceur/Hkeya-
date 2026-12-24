-- Règles métier exécutées par la base : aucune ne dépend de la bonne volonté de l'application.
-- Les fonctions « security definer » ont un search_path vide et ne sont pas appelables directement.

-- Un compte créé reçoit son profil, ses réglages et sa première notification -------------------------------------------

create function private.before_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.name := private.one_line(new.name);
  new.bio := private.tidy(new.bio);
  return new;
end $$;

create trigger before_profile before insert or update of name, bio on public.profiles for each row execute function private.before_profile();

create function private.on_user_created() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  wanted text := private.one_line(left(coalesce(new.raw_user_meta_data ->> 'name', ''), 200));
begin
  -- Nom absent ou réservé : un nom provisoire, que la personne changera. Refuser ici ferait échouer toute l'inscription.
  if char_length(wanted) < 2 or public.hkeya_normalize(wanted) ~ '(^| )(hkeya|حكايه)( |$)' then
    wanted := 'Voix ' || floor(1000 + random() * 9000)::int;
  end if;
  insert into public.profiles (id, name) values (new.id, left(wanted, 40));
  insert into public.inbox_settings (user_id) values (new.id);
  insert into public.notifications (user_id, kind) values (new.id, 'welcome');
  return new;
end $$;

create trigger on_user_created after insert on auth.users for each row execute function private.on_user_created();

-- Histoires : limite quotidienne, texte de recherche, date de modification ---------------------------------------------

create function private.before_story() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Un envoi à la fois par personne : sans ce verrou, vingt et un envois simultanés passeraient tous le contrôle.
    perform pg_advisory_xact_lock(hashtextextended(new.author_id::text, 0));
    if (select count(*) from private.recordings r where r.author_id = new.author_id and r.published_at > now() - interval '1 day') >= 20 then
      raise exception 'daily_limit' using errcode = 'P0001';
    end if;
    -- L'enregistrement est arrivé, n'a jamais servi, et le ménage ne l'a pas promis à l'effacement.
    update private.recordings r set published_at = now(), version = o.version from storage.objects o
    where r.audio_path = new.audio_path and r.author_id = new.author_id and r.published_at is null and r.condemned_at is null
      and o.bucket_id = 'stories' and o.name = r.audio_path;
    if not found then raise exception 'recording_unusable' using errcode = '42501'; end if;
  elsif (old.title, old.summary, old.place) is distinct from (new.title, new.summary, new.place) then
    -- Réécrite depuis sa relecture : la décision portait sur un autre texte, elle peut de nouveau être signalée.
    new.cleared_at := null;
  end if;
  new.title := private.one_line(new.title);
  new.summary := private.tidy(new.summary);
  new.place := private.one_line(new.place);
  -- Une seule fois : passer de public à privé puis à public ne remonte pas l'histoire en tête de liste.
  if new.visibility = 'public' and new.first_public_at is null then
    new.first_public_at := now();
    if tg_op = 'UPDATE' then new.published_at := now(); end if;
  end if;
  new.updated_at := now();
  new.search := public.hkeya_normalize(concat_ws(' ', new.title, new.summary, new.place,
    (select p.name from public.profiles p where p.id = new.author_id),
    (select r.names from public.regions r where r.code = new.region),
    (select t.names from public.themes t where t.code = new.theme)));
  return new;
end $$;

create trigger before_story before insert or update on public.stories for each row execute function private.before_story();

-- Un conteur change de nom : ses histoires restent trouvables sous le nouveau.
create function private.on_profile_renamed() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.stories set updated_at = now() where author_id = new.id;
  return new;
end $$;

create trigger on_profile_renamed after update of name on public.profiles
  for each row when (old.name is distinct from new.name) execute function private.on_profile_renamed();

-- Nouvelle histoire publique : on prévient les abonnés, une seule fois (contrainte d'unicité).
create function private.on_story_public() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, actor_id, story_id)
  select f.follower_id, 'new_story', new.author_id, new.id
  from public.follows f
  join public.inbox_settings i on i.user_id = f.follower_id and i.new_stories
  where f.teller_id = new.author_id
    and not exists (select 1 from public.blocks b where b.blocker_id = f.follower_id and b.blocked_id = new.author_id)
  on conflict do nothing;
  return new;
end $$;

create trigger on_story_public_insert after insert on public.stories
  for each row when (new.visibility = 'public' and new.status = 'published') execute function private.on_story_public();
create trigger on_story_public_update after update of visibility, status on public.stories
  for each row when (new.visibility = 'public' and new.status = 'published' and (old.visibility, old.status) is distinct from (new.visibility, new.status))
  execute function private.on_story_public();

-- Mercis et abonnements : compteurs tenus par la base, notifications respectueuses des réglages --------------------------

create function private.on_thanks() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  author uuid;
begin
  if tg_op = 'DELETE' then
    update public.stories set thanks_count = greatest(0, thanks_count - 1) where id = old.story_id;
    return old;
  end if;
  update public.stories set thanks_count = thanks_count + 1 where id = new.story_id returning author_id into author;
  insert into public.notifications (user_id, kind, actor_id, story_id)
  select author, 'thanks', new.user_id, new.story_id
  from public.inbox_settings i
  where i.user_id = author and i.thanks and author <> new.user_id
    and not exists (select 1 from public.blocks b where b.blocker_id = author and b.blocked_id = new.user_id)
  on conflict do nothing;
  return new;
end $$;

create trigger on_thanks after insert or delete on public.thanks for each row execute function private.on_thanks();

-- Suivre et bloquer au même instant se croiseraient sans se voir : les deux gestes prennent le même verrou, l'un après l'autre.
create function private.lock_pair(a uuid, b uuid) returns void
language sql set search_path = ''
as $$ select pg_advisory_xact_lock(hashtextextended(least(a, b)::text || greatest(a, b)::text, 1)) $$;

create function private.on_follow() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set follower_count = greatest(0, follower_count - 1) where id = old.teller_id;
    return old;
  end if;
  perform private.lock_pair(new.follower_id, new.teller_id);
  if exists (select 1 from public.blocks b where b.blocker_id = new.teller_id and b.blocked_id = new.follower_id) then
    raise exception 'blocked' using errcode = '42501';
  end if;
  update public.profiles set follower_count = follower_count + 1 where id = new.teller_id;
  insert into public.notifications (user_id, kind, actor_id)
  select new.teller_id, 'follow', new.follower_id from public.inbox_settings i where i.user_id = new.teller_id and i.follows
  on conflict do nothing;
  return new;
end $$;

create trigger on_follow after insert or delete on public.follows for each row execute function private.on_follow();

-- Bloquer quelqu'un coupe le lien dans les deux sens, et retire les notifications échangées.
create function private.on_block() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_pair(new.blocker_id, new.blocked_id);
  delete from public.follows
  where (follower_id = new.blocker_id and teller_id = new.blocked_id) or (follower_id = new.blocked_id and teller_id = new.blocker_id);
  delete from public.notifications
  where (user_id = new.blocker_id and actor_id = new.blocked_id) or (user_id = new.blocked_id and actor_id = new.blocker_id);
  return new;
end $$;

create trigger on_block after insert on public.blocks for each row execute function private.on_block();

-- Signalements ----------------------------------------------------------------------------------------------------------

create function private.before_report() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if num_nonnulls(new.story_id, new.teller_id) <> 1 then
    raise exception 'one_target' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.reporter_id::text, 2));
  if (select count(*) from public.reports r where r.reporter_id = new.reporter_id and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many_reports' using errcode = 'P0001';
  end if;
  if new.story_id is null then
    select p.id, p.name into new.about_id, new.about_title from public.profiles p where p.id = new.teller_id;
  else
    -- La ligne reste verrouillée jusqu'au décompte : trois signalements simultanés sont bien comptés tous les trois.
    -- Une histoire gardée pour soi ne se signale pas : la réponse dirait qu'elle existe.
    select s.author_id, s.title into new.about_id, new.about_title from public.stories s
    where s.id = new.story_id and s.visibility = 'public' for update;
  end if;
  if new.about_id is null then raise exception 'nothing_to_report' using errcode = '42501'; end if;
  return new;
end $$;

create trigger before_report before insert on public.reports for each row execute function private.before_report();

-- Trois signalements ouverts retirent l'histoire du public en attendant une relecture humaine.
-- Ne comptent que les comptes de plus d'un jour : trois comptes créés à l'instant ne suffisent pas à faire taire quelqu'un.
create function private.on_report() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  author uuid;
begin
  if new.story_id is null then return new; end if;
  if (
    select count(*) from public.reports r join public.profiles p on p.id = r.reporter_id
    where r.story_id = new.story_id and r.state = 'open' and p.created_at < now() - interval '1 day'
  ) >= 3 then
    update public.stories set status = 'review' where id = new.story_id and status = 'published' and cleared_at is null returning author_id into author;
    if author is not null then
      insert into public.notifications (user_id, kind, story_id) values (author, 'review', new.story_id) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;

create trigger on_report after insert on public.reports for each row execute function private.on_report();

-- Modération ------------------------------------------------------------------------------------------------------------
-- À lire dans l'éditeur SQL de Supabase : select * from private.moderation;

create view private.moderation as
select
  case when r.teller_id is null then 'histoire' else 'personne' end as sujet,
  r.story_id, r.about_id as person_id, p.name as nom,
  case when r.teller_id is null then max(coalesce(s.title, r.about_title)) end as titre,
  -- Changés depuis : un titre injurieux corrigé après coup se voit ici.
  array_agg(distinct r.about_title) filter (where r.about_title <> coalesce(s.title, case when r.teller_id is null then r.about_title else p.name end)) as avant,
  case when r.teller_id is not null then null else coalesce(s.status, 'effacée') end as etat,
  count(*) as signalements, array_agg(distinct r.reason) as motifs,
  array_agg(r.details order by r.created_at) filter (where r.details <> '') as details,
  min(r.created_at) as premier
from public.reports r
join public.profiles p on p.id = r.about_id
left join public.stories s on s.id = r.story_id
where r.state = 'open'
group by r.teller_id, r.story_id, case when r.story_id is null and r.teller_id is null then r.about_title end, r.about_id, p.name, s.status
order by count(*) desc, min(r.created_at);

-- Relue, rien à reprocher : elle revient, et de nouveaux signalements ne la retireront plus sans un humain, tant qu'elle n'est pas réécrite.
create function private.keep_story(story uuid) returns void
language sql set search_path = ''
as $$
  update public.stories set status = 'published', cleared_at = now() where id = story;
  update public.reports set state = 'rejected' where story_id = story and state = 'open';
  delete from public.notifications where story_id = story and kind = 'review';
$$;

-- Contraire aux règles : elle disparaît pour tous, et le ménage quotidien efface son enregistrement.
create function private.remove_story(story uuid) returns void
language sql set search_path = ''
as $$
  update public.stories set status = 'removed' where id = story;
  update public.reports set state = 'accepted' where story_id = story and state = 'open';
$$;

-- Signalements contre une personne ou contre une histoire qu'elle a effacée depuis, une fois la décision prise.
create function private.close_reports(person uuid, accepted boolean) returns void
language sql set search_path = ''
as $$
  update public.reports set state = case when accepted then 'accepted' else 'rejected' end where about_id = person and story_id is null and state = 'open';
$$;

revoke all on schema private from public;
revoke execute on all functions in schema private from public;
