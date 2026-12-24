-- Droits d'accès. Deux verrous : les privilèges disent quelles colonnes, les politiques RLS disent quelles lignes.

alter table public.themes enable row level security;
alter table public.regions enable row level security;
alter table public.profiles enable row level security;
alter table public.inbox_settings enable row level security;
alter table public.stories enable row level security;
alter table public.saves enable row level security;
alter table public.thanks enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.listens enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;

revoke all on all tables in schema public from anon, authenticated;
-- La clé serveur (modération, ménage) passe outre les politiques, mais pas les privilèges : depuis 2026 Supabase ne les donne plus d'office.
grant all on all tables in schema public to service_role;

-- Lecture publique : référentiels, histoires publiées et leurs conteurs ----------------------------------------------------

grant select on public.themes, public.regions, public.profiles to anon, authenticated;
-- Tout sauf `cleared_at` : que la modération ait relu une histoire ne regarde pas le public.
grant select (id, author_id, title, summary, lang, theme, region, place, duration_ms, audio_path, segments, visibility, status, tile_seed,
  thanks_count, search, published_at, first_public_at, updated_at) on public.stories to anon, authenticated;

create policy "référentiel public" on public.themes for select to anon, authenticated using (true);
create policy "référentiel public" on public.regions for select to anon, authenticated using (true);
-- Un nom devient public avec la première histoire publique, pas à l'inscription.
create policy "conteurs publiés" on public.profiles for select to anon, authenticated
  using (exists (select 1 from public.stories s where s.author_id = profiles.id and s.visibility = 'public' and s.status = 'published'));
create policy "mon profil" on public.profiles for select to authenticated using (id = (select auth.uid()));

create policy "histoires publiées" on public.stories for select to anon, authenticated
  using (visibility = 'public' and status = 'published');
create policy "mes histoires" on public.stories for select to authenticated
  using (author_id = (select auth.uid()));

-- Profil : seules quatre colonnes sont modifiables. Le compteur d'abonnés ne l'est pas. ----------------------------------

grant update (name, bio, region, door_seed) on public.profiles to authenticated;
create policy "modifier mon profil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Histoires : l'auteur ne peut toucher ni au statut de modération, ni aux mercis, ni au texte synchronisé, ni choisir l'identifiant.

grant insert (author_id, title, summary, lang, theme, region, place, duration_ms, audio_path, visibility, tile_seed) on public.stories to authenticated;
grant update (title, summary, lang, theme, region, place, visibility) on public.stories to authenticated;
grant delete on public.stories to authenticated;

create policy "publier en mon nom" on public.stories for insert to authenticated with check (author_id = (select auth.uid()));
create policy "modifier mes histoires" on public.stories for update to authenticated
  using (author_id = (select auth.uid()) and status <> 'removed') with check (author_id = (select auth.uid()));
create policy "supprimer mes histoires" on public.stories for delete to authenticated using (author_id = (select auth.uid()));

-- Gestes personnels : chacun ne voit et ne change que les siens ------------------------------------------------------------

grant select, insert, delete on public.saves, public.thanks, public.follows, public.blocks to authenticated;

create policy "mes gardées" on public.saves for select to authenticated using (user_id = (select auth.uid()));
create policy "garder" on public.saves for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.stories s where s.id = story_id));
create policy "ne plus garder" on public.saves for delete to authenticated using (user_id = (select auth.uid()));

-- « a-t-il bloqué celui qui demande ? » : la réponse passe par une fonction, car la liste des blocages reste privée.
create function private.has_blocked_me(teller uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.blocks b where b.blocker_id = teller and b.blocked_id = (select auth.uid())) $$;
revoke execute on function private.has_blocked_me(uuid) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.has_blocked_me(uuid) to authenticated;

create policy "mes mercis" on public.thanks for select to authenticated using (user_id = (select auth.uid()));
create policy "remercier" on public.thanks for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.stories s where s.id = story_id and s.author_id <> (select auth.uid()) and not private.has_blocked_me(s.author_id)));
create policy "retirer un merci" on public.thanks for delete to authenticated using (user_id = (select auth.uid()));

-- On ne suit et on ne bloque que quelqu'un que l'on peut déjà voir : sinon, un identifiant suffirait à lire le nom d'une personne discrète.
-- Par une fonction, car une politique de « follows » qui lirait « profiles » tournerait en rond.
create function private.can_meet(person uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.stories s where s.author_id = person and s.visibility = 'public' and s.status = 'published')
      or exists (select 1 from public.notifications n where n.user_id = (select auth.uid()) and n.actor_id = person)
      or exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.teller_id = person)
$$;
revoke execute on function private.can_meet(uuid) from public;
grant execute on function private.can_meet(uuid) to authenticated;

create policy "mes suivis" on public.follows for select to authenticated using (follower_id = (select auth.uid()));
create policy "suivre" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and private.can_meet(teller_id) and not private.has_blocked_me(teller_id));
create policy "ne plus suivre" on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

create policy "mes blocages" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "bloquer" on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()) and private.can_meet(blocked_id));
create policy "débloquer" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));

grant select on public.listens to authenticated;
create policy "mon mur" on public.listens for select to authenticated using (user_id = (select auth.uid()));

-- Notifications : la base les écrit, la personne les lit et les marque comme lues ------------------------------------------

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "mes notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "marquer comme lue" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "effacer" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- On voit aussi le nom des personnes que l'on suit, que l'on a bloquées, ou qui nous ont écrit une notification.
create policy "personnes connues" on public.profiles for select to authenticated using (
  exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.teller_id = profiles.id)
  or exists (select 1 from public.blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = profiles.id)
  or exists (select 1 from public.notifications n where n.user_id = (select auth.uid()) and n.actor_id = profiles.id)
);

grant select on public.inbox_settings to authenticated;
grant update (new_stories, thanks, follows) on public.inbox_settings to authenticated;
create policy "mes réglages" on public.inbox_settings for select to authenticated using (user_id = (select auth.uid()));
create policy "changer mes réglages" on public.inbox_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Signalements : envoyés en son nom, relus par leur seul auteur, traités par la modération (clé serveur) --------------------

-- Ni la personne visée ni le titre d'alors ne se relisent : ils servent à la modération.
grant select (id, reporter_id, story_id, teller_id, reason, details, state, created_at) on public.reports to authenticated;
grant insert (reporter_id, story_id, teller_id, reason, details) on public.reports to authenticated;
create policy "mes signalements" on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "signaler" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));
