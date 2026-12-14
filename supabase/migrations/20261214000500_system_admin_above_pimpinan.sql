-- Hierarchy: system_admin > pimpinan > validator > petugas.
-- 1. system_admin can change pimpinan's role (and validator/petugas),
--    but cannot change the role of another system_admin (peer protection).
-- 2. pimpinan cannot change another pimpinan or any system_admin, and cannot promote to system_admin.

create or replace function set_pengguna_role(target_user_id uuid, new_role app_role)
returns void
language plpgsql security definer set search_path = public as $$
declare
  old_role app_role;
  sys_admin_count int;
begin
  if not app_has_role('pimpinan', 'system_admin') then
    raise exception 'peran_tidak_diizinkan' using errcode = '42501';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'tidak_boleh_ubah_peran_sendiri' using errcode = '42501';
  end if;

  if new_role = 'admin' then
    raise exception 'peran_tidak_tersedia' using errcode = '22023';
  end if;

  select role into old_role from public.profiles where id = target_user_id;
  if not found then
    raise exception 'pengguna_tidak_ditemukan' using errcode = '22023';
  end if;

  if old_role = new_role then
    return;
  end if;

  -- Nobody (including another system_admin) can alter a system_admin's role.
  if old_role in ('system_admin', 'admin') then
    raise exception 'tidak_boleh_ubah_system_admin' using errcode = '42501';
  end if;

  -- Pimpinan cannot alter another pimpinan or promote someone to system_admin.
  if app_current_role() = 'pimpinan' then
    if old_role = 'pimpinan' then
      raise exception 'tidak_boleh_ubah_pimpinan' using errcode = '42501';
    end if;
    if new_role = 'system_admin' then
      raise exception 'hanya_system_admin' using errcode = '42501';
    end if;
  end if;

  if old_role in ('pimpinan', 'system_admin') and new_role not in ('pimpinan', 'system_admin') then
    select count(*) into sys_admin_count from public.profiles where role in ('pimpinan', 'system_admin');
    if sys_admin_count <= 1 then
      raise exception 'system_admin_terakhir' using errcode = '22023';
    end if;
  end if;

  update public.profiles set role = new_role where id = target_user_id;

  insert into public.audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru, user_id)
  values (
    'profiles',
    target_user_id,
    'UBAH_PERAN',
    jsonb_build_object('role', old_role),
    jsonb_build_object('role', new_role),
    auth.uid()
  );
end $$;

revoke all on function set_pengguna_role(uuid, app_role) from public;
grant execute on function set_pengguna_role(uuid, app_role) to authenticated;
