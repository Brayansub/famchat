-- FamChat · fotos (tarefas, agenda, perfil). Rode depois do 001_base.sql.
-- Cada foto fica numa pasta com o id da família: <family_id>/<arquivo>.jpg
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false)
on conflict (id) do nothing;

create policy fotos_read on storage.objects for select
  using (bucket_id = 'fotos' and (storage.foldername(name))[1]::uuid in (select my_family_ids()));
create policy fotos_insert on storage.objects for insert
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1]::uuid in (select my_family_ids()));
