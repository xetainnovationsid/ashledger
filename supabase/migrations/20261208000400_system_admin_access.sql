-- Grant system_admin full administrative access plus exclusive user & role management RPCs.

create or replace function app_has_role(variadic roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    app_current_role() = any(roles)
    or (app_current_role() in ('pimpinan', 'system_admin') and 'admin'::app_role = any(roles)),
    false
  )
$$;

create or replace function list_pengguna()
returns table (
  id uuid,
  nama text,
  email text,
  role app_role,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not app_has_role('pimpinan', 'system_admin') then
    raise exception 'peran_tidak_diizinkan' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.nama,
    u.email::text,
    p.role,
    p.created_at,
    u.last_sign_in_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  order by u.last_sign_in_at desc nulls last, p.created_at desc;
end $$;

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

revoke all on function list_pengguna() from public;
grant execute on function list_pengguna() to authenticated;

revoke all on function set_pengguna_role(uuid, app_role) from public;
grant execute on function set_pengguna_role(uuid, app_role) to authenticated;
