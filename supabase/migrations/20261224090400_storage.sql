-- Enregistrements audio : compartiment privé. On n'écoute un fichier que si l'on a le droit de voir son histoire.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stories', 'stories', false, 26214400, array['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/3gpp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- La voix entendue est celle qui a été publiée : un fichier remplacé après coup, par une adresse d'envoi signée d'avance, change de version.
create function private.is_audible(path text, file_version text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.stories s join private.recordings r on r.audio_path = s.audio_path
    where s.audio_path = path and s.visibility = 'public' and s.status = 'published' and r.version is not distinct from file_version)
$$;
revoke execute on function private.is_audible(text, text) from public;
grant execute on function private.is_audible(text, text) to anon, authenticated;

create policy "écouter une histoire publiée" on storage.objects for select to anon, authenticated
  using (bucket_id = 'stories' and private.is_audible(name, version));

-- Une histoire retirée par la modération n'est plus audible, même par son auteur.
create policy "écouter mes enregistrements" on storage.objects for select to authenticated
  using (bucket_id = 'stories' and (storage.foldername(name))[1] = (select auth.uid())::text and not exists (
    select 1 from public.stories s where s.audio_path = objects.name and s.status = 'removed'));

-- Un fichier se dépose sous un chemin annoncé (public.announce_recording), et avant sa fiche : ensuite, la voix ne change plus.
create function private.can_upload(path text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from private.recordings r
    where r.audio_path = path and r.author_id = (select auth.uid()) and r.published_at is null and r.condemned_at is null)
$$;
revoke execute on function private.can_upload(text) from public;
grant execute on function private.can_upload(text) to authenticated;

create policy "déposer dans mon dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'stories' and private.can_upload(name));

-- On efface d'abord l'histoire, puis son enregistrement : l'inverse laisserait remplacer la voix d'une histoire déjà remerciée ou relue.
create policy "effacer un enregistrement sans histoire" on storage.objects for delete to authenticated
  using (bucket_id = 'stories' and (storage.foldername(name))[1] = (select auth.uid())::text and not exists (
    select 1 from public.stories s where s.audio_path = objects.name));
