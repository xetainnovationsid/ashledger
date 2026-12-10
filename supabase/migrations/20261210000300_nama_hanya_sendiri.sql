-- A display name can only be changed by its owner; nobody may rename another user's account.

create or replace function set_pengguna_nama(target_user_id uuid, new_nama text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  old_nama text;
  trimmed_nama text := trim(coalesce(new_nama, ''));
begin
  if not app_has_role('pimpinan', 'system_admin') then
    raise exception 'peran_tidak_diizinkan' using errcode = '42501';
  end if;

  if target_user_id is distinct from auth.uid() then
    raise exception 'hanya_nama_sendiri' using errcode = '42501';
  end if;

  if length(trimmed_nama) = 0 then
    raise exception 'nama_wajib' using errcode = '22023';
  end if;

  select nama into old_nama from public.profiles where id = target_user_id;
  if not found then
    raise exception 'pengguna_tidak_ditemukan' using errcode = '22023';
  end if;

  if old_nama is not distinct from trimmed_nama then
    return;
  end if;

  update public.profiles set nama = trimmed_nama where id = target_user_id;

  insert into public.audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru, user_id)
  values (
    'profiles',
    target_user_id,
    'UBAH_NAMA',
    jsonb_build_object('nama', old_nama),
    jsonb_build_object('nama', trimmed_nama),
    auth.uid()
  );
end $$;

revoke all on function set_pengguna_nama(uuid, text) from public;
grant execute on function set_pengguna_nama(uuid, text) to authenticated;
