-- 1) Nobody may change their own role (prevents self-promotion / self-demotion by pimpinan or system_admin).
-- 2) The legacy 'admin' role is merged into 'system_admin': existing accounts are converted and
--    'admin' can no longer be assigned. The enum value itself stays (Postgres cannot drop it safely);
--    app_has_role() already lets system_admin satisfy every 'admin' check.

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

-- Convert existing legacy admins, with an audit record per account (idempotent: no rows left on re-run).
with converted as (
  update public.profiles set role = 'system_admin' where role = 'admin' returning id
)
insert into public.audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru, user_id)
select 'profiles', id, 'UBAH_PERAN', jsonb_build_object('role', 'admin'), jsonb_build_object('role', 'system_admin'), null
from converted;
