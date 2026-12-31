-- Règles tenues par la base, quel que soit le programme qui lui parle.

-- Un compte s'ouvre : son profil naît avec lui. Un nom absent, trop court ou réservé ne bloque pas l'inscription.
create function private.on_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text := pg_catalog.left(private.one_line(coalesce(new.raw_user_meta_data ->> 'name', '')), 40);
begin
  if pg_catalog.char_length(v_name) < 2 or public.hkeya_normalize(v_name) ~ '(^| )(hkeya|حكايه)( |$)' then
    v_name := 'Visiteur ' || pg_catalog.lpad((pg_catalog.floor(pg_catalog.random() * 10000))::int::text, 4, '0');
  end if;
  insert into public.profiles (id, name) values (new.id, v_name);
  return new;
end
$$;
create trigger on_new_user after insert on auth.users for each row execute function private.on_new_user();

-- Nettoyage des textes avant toute vérification de longueur.
create function private.clean_profile() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.name := private.one_line(new.name);
  return new;
end
$$;
create trigger clean_profile before insert or update on public.profiles for each row execute function private.clean_profile();

create function private.clean_visit() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.note := private.tidy(new.note);
  return new;
end
$$;
create trigger clean_visit before insert or update on public.visits for each row execute function private.clean_visit();

-- Dix propositions par jour. Le verrou empêche deux envois simultanés de passer ensemble sous la limite.
create function private.before_suggestion() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.name := private.one_line(new.name);
  new.text := private.tidy(new.text);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 1));
  -- Un envoi répété après une coupure ne compte pas deux fois.
  if exists (select from public.suggestions s where s.id = new.id) then
    return new;
  end if;
  if (select pg_catalog.count(*) from private.sent_suggestions s
      where s.user_id = new.user_id and s.sent_at > pg_catalog.now() - interval '1 day') >= 10 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  insert into private.sent_suggestions (user_id) values (new.user_id);
  return new;
end
$$;
create trigger before_suggestion before insert on public.suggestions for each row execute function private.before_suggestion();

-- Enregistre une sortie d'un bloc : l'en-tête, les étapes, les prénoms et la liste. Une coupure au milieu n'en laisse pas la moitié.
create function public.save_outing(p_outing jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := (p_outing ->> 'id')::uuid;
  v_owner uuid;
  v_stops jsonb := coalesce(p_outing -> 'stops', '[]');
  v_people jsonb := coalesce(p_outing -> 'people', '[]');
  v_pack jsonb := coalesce(p_outing -> 'pack', '[]');
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if pg_catalog.jsonb_array_length(v_stops) > 8 or pg_catalog.jsonb_array_length(v_people) > 20 or pg_catalog.jsonb_array_length(v_pack) > 40 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  -- Un seul enregistrement à la fois par personne : deux téléphones ne mélangent pas leurs étapes.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 0));

  select o.user_id into v_owner from public.outings o where o.id = v_id;
  if v_owner is not null and v_owner <> v_user then
    raise exception 'not_yours' using errcode = '42501';
  end if;
  if v_owner is null and (select pg_catalog.count(*) from public.outings o where o.user_id = v_user) >= 200 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;

  insert into public.outings (id, user_id, title, day, starts_at, from_region, note, updated_at)
  values (
    v_id, v_user, private.one_line(coalesce(p_outing ->> 'title', '')), (p_outing ->> 'day')::date, (p_outing ->> 'starts_at')::time,
    p_outing ->> 'from_region', private.tidy(coalesce(p_outing ->> 'note', '')), pg_catalog.now()
  )
  on conflict (id) do update set
    title = excluded.title, day = excluded.day, starts_at = excluded.starts_at, from_region = excluded.from_region,
    note = excluded.note, updated_at = excluded.updated_at;

  delete from public.outing_stops s where s.outing_id = v_id;
  insert into public.outing_stops (outing_id, position, id, place_id, label, minutes)
  select v_id, n, e ->> 'id', e ->> 'place_id', private.one_line(coalesce(e ->> 'label', '')), (e ->> 'minutes')::smallint
  from pg_catalog.jsonb_array_elements(v_stops) with ordinality as t (e, n);

  delete from public.outing_people s where s.outing_id = v_id;
  insert into public.outing_people (outing_id, position, name)
  select v_id, n, private.one_line(e)
  from pg_catalog.jsonb_array_elements_text(v_people) with ordinality as t (e, n);

  delete from public.outing_pack s where s.outing_id = v_id;
  insert into public.outing_pack (outing_id, position, id, text, done)
  select v_id, n, e ->> 'id', private.one_line(coalesce(e ->> 'text', '')), coalesce((e ->> 'done')::boolean, false)
  from pg_catalog.jsonb_array_elements(v_pack) with ordinality as t (e, n);
end
$$;

-- Supprime le compte de la personne qui appelle, et tout ce qui en dépend.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end
$$;
