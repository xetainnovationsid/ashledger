-- Evidence photo bucket. Runs only where Supabase Storage exists; elsewhere it is a no-op. Idempotent.
-- Object path convention: <kejadian_id>/<file name>.
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage schema not found; skipping bucket setup';
    return;
  end if;

  insert into storage.buckets (id, name, public) values ('bukti', 'bukti', false)
  on conflict (id) do nothing;

  execute 'drop policy if exists bukti_select on storage.objects';
  execute $p$create policy bukti_select on storage.objects for select to authenticated
    using (bucket_id = 'bukti' and public.kejadian_dapat_dilihat(((storage.foldername(name))[1])::uuid))$p$;

  execute 'drop policy if exists bukti_insert on storage.objects';
  execute $p$create policy bukti_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'bukti' and public.kejadian_dapat_diubah(((storage.foldername(name))[1])::uuid))$p$;

  execute 'drop policy if exists bukti_delete on storage.objects';
  execute $p$create policy bukti_delete on storage.objects for delete to authenticated
    using (bucket_id = 'bukti' and public.kejadian_dapat_diubah(((storage.foldername(name))[1])::uuid))$p$;
end $$;
