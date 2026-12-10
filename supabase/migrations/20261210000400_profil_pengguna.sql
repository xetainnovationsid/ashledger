-- Self-service profile: government/job details, avatar, and account deactivation. Idempotent.
--
-- Account "deletion" is a deactivation on purpose: kejadian, komponen_kerugian, audit_log and other tables
-- reference profiles(id) as the assessor/validator (rules 3 and 7), so the row must stay. Personal details are
-- erased, the role is reset and the account loses all access.

alter table profiles
  add column if not exists nip text check (nip is null or nip ~ '^[0-9]{18}$'),
  add column if not exists jabatan text check (jabatan is null or length(jabatan) <= 120),
  add column if not exists pangkat_golongan text check (pangkat_golongan is null or length(pangkat_golongan) <= 60),
  add column if not exists status_kepegawaian text check (status_kepegawaian is null or status_kepegawaian in ('pns', 'pppk', 'non_asn')),
  add column if not exists unit_kerja text check (unit_kerja is null or length(unit_kerja) <= 120),
  add column if not exists telepon text check (telepon is null or telepon ~ '^[0-9+() -]{6,20}$'),
  add column if not exists foto_path text,
  add column if not exists dinonaktifkan_pada timestamptz;

-- A deactivated account has no role, so every RLS check that goes through app_has_role() fails for it.
create or replace function app_current_role() returns app_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and dinonaktifkan_pada is null
$$;

-- ---------------------------------------------------------------- update own profile
create or replace function set_profil_saya(
  p_nama text,
  p_nip text,
  p_jabatan text,
  p_pangkat_golongan text,
  p_status_kepegawaian text,
  p_unit_kerja text,
  p_telepon text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  old_row public.profiles%rowtype;
  new_nama text := trim(coalesce(p_nama, ''));
  old_json jsonb := '{}'::jsonb;
  new_json jsonb := '{}'::jsonb;
begin
  if me is null then
    raise exception 'belum_masuk' using errcode = '42501';
  end if;

  select * into old_row from public.profiles where id = me and dinonaktifkan_pada is null;
  if not found then
    raise exception 'pengguna_tidak_ditemukan' using errcode = '22023';
  end if;

  if length(new_nama) = 0 then
    raise exception 'nama_wajib' using errcode = '22023';
  end if;
  if length(new_nama) > 120 then
    raise exception 'nama_terlalu_panjang' using errcode = '22023';
  end if;

  update public.profiles set
    nama = new_nama,
    nip = nullif(trim(coalesce(p_nip, '')), ''),
    jabatan = nullif(trim(coalesce(p_jabatan, '')), ''),
    pangkat_golongan = nullif(trim(coalesce(p_pangkat_golongan, '')), ''),
    status_kepegawaian = nullif(trim(coalesce(p_status_kepegawaian, '')), ''),
    unit_kerja = nullif(trim(coalesce(p_unit_kerja, '')), ''),
    telepon = nullif(trim(coalesce(p_telepon, '')), '')
  where id = me;

  -- Record only the fields that actually changed.
  declare
    f text;
    o jsonb := to_jsonb(old_row);
    n jsonb;
  begin
    select to_jsonb(p) into n from public.profiles p where p.id = me;
    foreach f in array array['nama', 'nip', 'jabatan', 'pangkat_golongan', 'status_kepegawaian', 'unit_kerja', 'telepon'] loop
      if (o -> f) is distinct from (n -> f) then
        old_json := old_json || jsonb_build_object(f, o -> f);
        new_json := new_json || jsonb_build_object(f, n -> f);
      end if;
    end loop;
  end;

  if new_json <> '{}'::jsonb then
    insert into public.audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru, user_id)
    values ('profiles', me, 'UBAH_PROFIL', old_json, new_json, me);
  end if;
end $$;

-- ---------------------------------------------------------------- avatar
-- The client uploads to the "avatar" bucket under <user id>/<file>, then registers the path here.
-- Returns the previous path so the client can delete the old object.
create or replace function set_foto_profil(p_path text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  old_path text;
begin
  if me is null then
    raise exception 'belum_masuk' using errcode = '42501';
  end if;
  if p_path is not null and split_part(p_path, '/', 1) <> me::text then
    raise exception 'foto_bukan_milik_sendiri' using errcode = '42501';
  end if;

  select foto_path into old_path from public.profiles where id = me and dinonaktifkan_pada is null;
  if not found then
    raise exception 'pengguna_tidak_ditemukan' using errcode = '22023';
  end if;

  if old_path is not distinct from p_path then
    return old_path;
  end if;

  update public.profiles set foto_path = p_path where id = me;

  insert into public.audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru, user_id)
  values (
    'profiles', me, 'UBAH_FOTO',
    jsonb_build_object('foto', old_path is not null),
    jsonb_build_object('foto', p_path is not null),
    me
  );

  return old_path;
end $$;

-- ---------------------------------------------------------------- deactivate own account
create or replace function nonaktifkan_akun_saya()
returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  old_role app_role;
  old_foto text;
  leaders int;
begin
  if me is null then
    raise exception 'belum_masuk' using errcode = '42501';
  end if;

  select role, foto_path into old_role, old_foto
  from public.profiles where id = me and dinonaktifkan_pada is null;
  if not found then
    raise exception 'pengguna_tidak_ditemukan' using errcode = '22023';
  end if;

  if old_role in ('pimpinan', 'system_admin', 'admin') then
    select count(*) into leaders from public.profiles
    where role in ('pimpinan', 'system_admin', 'admin') and dinonaktifkan_pada is null;
    if leaders <= 1 then
      raise exception 'system_admin_terakhir' using errcode = '22023';
    end if;
  end if;

  update public.profiles set
    role = 'petugas',
    nip = null,
    jabatan = null,
    pangkat_golongan = null,
    status_kepegawaian = null,
    unit_kerja = null,
    telepon = null,
    foto_path = null,
    dinonaktifkan_pada = now()
  where id = me;

  insert into public.audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru, user_id)
  values (
    'profiles', me, 'NONAKTIF_AKUN',
    jsonb_build_object('role', old_role),
    jsonb_build_object('dinonaktifkan', true),
    me
  );

  return old_foto;
end $$;

revoke all on function set_profil_saya(text, text, text, text, text, text, text) from public;
grant execute on function set_profil_saya(text, text, text, text, text, text, text) to authenticated;
revoke all on function set_foto_profil(text) from public;
grant execute on function set_foto_profil(text) to authenticated;
revoke all on function nonaktifkan_akun_saya() from public;
grant execute on function nonaktifkan_akun_saya() to authenticated;

-- Deactivated accounts no longer appear in user management.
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
  where p.dinonaktifkan_pada is null
  order by u.last_sign_in_at desc nulls last, p.created_at desc;
end $$;

-- ---------------------------------------------------------------- avatar bucket (Supabase Storage only)
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage schema not found; skipping avatar bucket setup';
    return;
  end if;

  insert into storage.buckets (id, name, public) values ('avatar', 'avatar', false)
  on conflict (id) do nothing;

  -- Size and type limits exist only on the real Supabase storage schema.
  begin
    execute $q$update storage.buckets
      set file_size_limit = 1048576, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
      where id = 'avatar'$q$;
  exception when undefined_column then
    raise notice 'storage.buckets has no size/type limit columns; skipping';
  end;

  execute 'drop policy if exists avatar_select on storage.objects';
  execute $p$create policy avatar_select on storage.objects for select to authenticated
    using (bucket_id = 'avatar' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.app_has_role('validator', 'pimpinan', 'admin')))$p$;

  execute 'drop policy if exists avatar_insert on storage.objects';
  execute $p$create policy avatar_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'avatar' and (storage.foldername(name))[1] = auth.uid()::text)$p$;

  execute 'drop policy if exists avatar_delete on storage.objects';
  execute $p$create policy avatar_delete on storage.objects for delete to authenticated
    using (bucket_id = 'avatar' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
end $$;
