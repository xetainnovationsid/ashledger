-- Remove automatic profile/role creation on auth.users insert.
-- New users can still sign up / sign in at the auth provider level, but they receive
-- no profile and no role until a System Admin (or Pimpinan) registers them manually.

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists handle_new_user();

create or replace function daftarkan_pengguna(
  p_email text,
  p_role app_role,
  p_nama text default null
)
returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user_id uuid;
  v_meta jsonb;
  v_nama text;
begin
  if not app_has_role('pimpinan', 'system_admin') then
    raise exception 'peran_tidak_diizinkan' using errcode = '42501';
  end if;

  if length(v_email) = 0 then
    raise exception 'email_wajib' using errcode = '22023';
  end if;

  if p_role = 'admin' then
    raise exception 'peran_tidak_tersedia' using errcode = '22023';
  end if;

  select u.id, u.raw_user_meta_data
    into v_user_id, v_meta
  from auth.users u
  where lower(u.email) = v_email
  limit 1;

  if v_user_id is null then
    raise exception 'akun_belum_terdaftar_auth' using errcode = '22023';
  end if;

  if exists (select 1 from public.profiles where id = v_user_id) then
    raise exception 'pengguna_sudah_terdaftar' using errcode = '22023';
  end if;

  v_nama := coalesce(
    nullif(trim(coalesce(p_nama, '')), ''),
    nullif(trim(coalesce(v_meta->>'nama', v_meta->>'full_name', v_meta->>'name', '')), ''),
    v_email
  );

  insert into public.profiles (id, nama, role)
  values (v_user_id, v_nama, p_role);

  insert into public.audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru, user_id)
  values (
    'profiles',
    v_user_id,
    'DAFTARKAN_PENGGUNA',
    null,
    jsonb_build_object('email', v_email, 'nama', v_nama, 'role', p_role),
    auth.uid()
  );

  return v_user_id;
end $$;

revoke all on function daftarkan_pengguna(text, app_role, text) from public;
grant execute on function daftarkan_pengguna(text, app_role, text) to authenticated;
