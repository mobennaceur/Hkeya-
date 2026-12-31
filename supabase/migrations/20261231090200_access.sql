-- Qui voit quoi. Tout est fermé, puis on ouvre le strict nécessaire, colonne par colonne.

alter table public.places enable row level security;
alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.visits enable row level security;
alter table public.outings enable row level security;
alter table public.outing_stops enable row level security;
alter table public.outing_people enable row level security;
alter table public.outing_pack enable row level security;
alter table public.suggestions enable row level security;
alter table private.sent_suggestions enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
-- Une table ou une fonction ajoutée plus tard naît fermée, elle aussi.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

-- Les contraintes et les déclencheurs s'exécutent avec les droits de la personne qui écrit.
grant usage on schema private to authenticated;
grant execute on function private.tidy(text), private.one_line(text) to authenticated;
grant execute on function public.hkeya_normalize(text) to authenticated;

-- Lieux : une liste publique, en lecture seule.
grant select on public.places to anon, authenticated;
create policy "les lieux sont publics" on public.places for select to anon, authenticated using (true);

-- Profil : chacun le sien, et seul le nom se change.
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
create policy "voir son profil" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "changer son nom" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Carnet.
grant select, delete on public.saves to authenticated;
grant insert (user_id, place_id) on public.saves to authenticated;
create policy "voir ses lieux gardés" on public.saves for select to authenticated using (user_id = (select auth.uid()));
create policy "garder un lieu" on public.saves for insert to authenticated with check (user_id = (select auth.uid()));
create policy "ne plus garder un lieu" on public.saves for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, delete on public.visits to authenticated;
-- Un envoi répété récrit la ligne entière : la clé y figure, mais la règle empêche de la donner à quelqu'un d'autre.
grant update on public.visits to authenticated;
create policy "voir ses visites" on public.visits for select to authenticated using (user_id = (select auth.uid()));
create policy "ajouter une visite" on public.visits for insert to authenticated with check (user_id = (select auth.uid()));
create policy "corriger une visite" on public.visits for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "retirer une visite" on public.visits for delete to authenticated using (user_id = (select auth.uid()));

-- Sorties : on les lit et on les supprime. L'écriture passe par save_outing, qui vérifie les limites et écrit tout d'un bloc.
grant select, delete on public.outings to authenticated;
grant select on public.outing_stops, public.outing_people, public.outing_pack to authenticated;
create policy "voir ses sorties" on public.outings for select to authenticated using (user_id = (select auth.uid()));
create policy "supprimer une sortie" on public.outings for delete to authenticated using (user_id = (select auth.uid()));
create policy "voir ses étapes" on public.outing_stops for select to authenticated
  using (exists (select from public.outings o where o.id = outing_id and o.user_id = (select auth.uid())));
create policy "voir ses prénoms" on public.outing_people for select to authenticated
  using (exists (select from public.outings o where o.id = outing_id and o.user_id = (select auth.uid())));
create policy "voir sa liste" on public.outing_pack for select to authenticated
  using (exists (select from public.outings o where o.id = outing_id and o.user_id = (select auth.uid())));

-- Propositions : l'état ne se choisit pas, et une proposition déjà traitée ne se retire plus.
grant select, delete on public.suggestions to authenticated;
grant insert (id, user_id, name, region, kind, text) on public.suggestions to authenticated;
create policy "voir ses propositions" on public.suggestions for select to authenticated using (user_id = (select auth.uid()));
create policy "proposer un lieu" on public.suggestions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "retirer une proposition" on public.suggestions for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'received');

grant execute on function public.save_outing(jsonb), public.delete_my_account() to authenticated;
