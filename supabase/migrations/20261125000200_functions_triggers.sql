-- Helper functions, business-rule triggers and audit trail. Idempotent.

-- ---------------------------------------------------------------- role helpers
create or replace function app_current_role() returns app_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function app_has_role(variadic roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(app_current_role() = any(roles), false)
$$;

-- Creates a profile for each new auth user. Role is never taken from user-supplied metadata.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, nama) values (new.id, coalesce(new.raw_user_meta_data->>'nama', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create or replace function active_ref_versi() returns uuid
language sql stable security definer set search_path = public as $$
  select id from ref_versi where aktif limit 1
$$;

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------- closure / validation check
-- Returns the list of reasons why a record cannot move forward. Empty array = ready.
-- p_tutup = true applies the stricter rules for closing a record.
create or replace function kejadian_masalah(p_id uuid, p_tutup boolean) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare
  k kejadian%rowtype;
  masalah text[] := '{}';
  kolom text;
  n_komponen int;
  n_ditaksir int;
  aturan kewajiban_taksir;
  r record;
begin
  select * into k from kejadian where id = p_id;
  if not found then return array['kejadian_tidak_ditemukan']; end if;

  -- Required columns: filled, or an explicit recorded reason in kolom_tidak_diisi.
  foreach kolom in array array['jam','lat','lng','luas_terdampak_m2','penyebab'] loop
    if to_jsonb(k)->>kolom is null
       and length(trim(coalesce(k.kolom_tidak_diisi->>kolom, ''))) = 0 then
      masalah := array_append(masalah, ('kolom_wajib:' || kolom)::text);
    end if;
  end loop;

  select count(*), count(*) filter (where keputusan = 'ditaksir')
    into n_komponen, n_ditaksir from komponen_kerugian where kejadian_id = p_id;
  if n_komponen = 0 then masalah := array_append(masalah, 'tanpa_komponen_kerugian'::text); end if;

  select a.kewajiban into aturan from ref_aturan_taksiran a
   where a.versi_id = coalesce(k.ref_versi_id, active_ref_versi()) and a.jenis_objek = k.jenis_objek;
  if aturan = 'wajib' and n_ditaksir = 0 then masalah := array_append(masalah, 'taksiran_wajib'::text); end if;

  for r in select id from komponen_kerugian
            where kejadian_id = p_id and keputusan = 'ditaksir' and nilai_final is null loop
    masalah := array_append(masalah, ('nilai_final_belum_divalidasi:' || r.id)::text);
  end loop;

  if p_tutup and k.pendataan_berlanjut then masalah := array_append(masalah, 'masih_dalam_pendataan'::text); end if;
  return masalah;
end $$;

-- ---------------------------------------------------------------- kejadian guard
create or replace function kejadian_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  masalah text[];
  peran app_role := app_current_role();
  ignored text[] := array['status','catatan_pengembalian','updated_at','ditutup_pada',
                          'pendataan_berlanjut','tindak_lanjut_tanggal'];
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'record_baru_harus_draft'; end if;
    new.dibuat_oleh := coalesce(new.dibuat_oleh, auth.uid());
    new.ref_versi_id := coalesce(new.ref_versi_id, active_ref_versi());
    return new;
  end if;

  if old.status = 'ditutup' then raise exception 'record_sudah_ditutup'; end if;

  -- Validators review; they do not rewrite field data.
  if peran = 'validator' and
     (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(new)) where key <> all(ignored))
     is distinct from
     (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(old)) where key <> all(ignored)) then
    raise exception 'validator_tidak_boleh_mengubah_data_lapangan';
  end if;

  if new.status is distinct from old.status then
    if old.status = 'draft' and new.status = 'diajukan' then
      if not coalesce(peran in ('petugas','admin'), false) then raise exception 'peran_tidak_diizinkan'; end if;
    elsif old.status = 'dikembalikan' and new.status = 'diajukan' then
      if not coalesce(peran in ('petugas','admin'), false) then raise exception 'peran_tidak_diizinkan'; end if;
      new.catatan_pengembalian := null;
    elsif old.status in ('diajukan','divalidasi') and new.status = 'dikembalikan' then
      if not coalesce(peran in ('validator','admin'), false) then raise exception 'peran_tidak_diizinkan'; end if;
      if length(trim(coalesce(new.catatan_pengembalian,''))) = 0 then raise exception 'komentar_pengembalian_wajib'; end if;
    elsif old.status = 'diajukan' and new.status = 'divalidasi' then
      if not coalesce(peran in ('validator','admin'), false) then raise exception 'peran_tidak_diizinkan'; end if;
      masalah := kejadian_masalah(new.id, false);
      if array_length(masalah, 1) > 0 then raise exception 'validasi_ditolak: %', array_to_string(masalah, ', '); end if;
    elsif old.status = 'divalidasi' and new.status = 'ditutup' then
      if not coalesce(peran in ('validator','admin'), false) then raise exception 'peran_tidak_diizinkan'; end if;
      masalah := kejadian_masalah(new.id, true);
      if array_length(masalah, 1) > 0 then raise exception 'tutup_ditolak: %', array_to_string(masalah, ', '); end if;
      new.ditutup_pada := now();
    else
      raise exception 'transisi_status_tidak_valid: % -> %', old.status, new.status;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists kejadian_guard_trg on kejadian;
create trigger kejadian_guard_trg before insert or update on kejadian
  for each row execute function kejadian_guard();
drop trigger if exists kejadian_touch_trg on kejadian;
create trigger kejadian_touch_trg before update on kejadian
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------- komponen guard
create or replace function komponen_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  peran app_role := app_current_role();
  uid uuid := auth.uid();
  status_induk status_kejadian;
begin
  select status, coalesce(new.ref_versi_id, ref_versi_id) into status_induk, new.ref_versi_id
    from kejadian where id = new.kejadian_id;
  if status_induk = 'ditutup' then raise exception 'record_sudah_ditutup'; end if;

  if tg_op = 'INSERT' then
    if new.keputusan = 'ditaksir' then new.penilai := coalesce(new.penilai, uid); end if;
    new.tanggal_penilaian := coalesce(new.tanggal_penilaian, current_date);
  end if;

  -- Validators review values; they do not rewrite what the officer assessed.
  if tg_op = 'UPDATE' and peran = 'validator' and
     (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(new))
       where key <> all(array['nilai_final','alasan_revisi','validator','tanggal_validasi','updated_at',
                              'sumber_pembanding','nilai_pembanding','status_verifikasi']))
     is distinct from
     (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(old))
       where key <> all(array['nilai_final','alasan_revisi','validator','tanggal_validasi','updated_at',
                              'sumber_pembanding','nilai_pembanding','status_verifikasi'])) then
    raise exception 'validator_hanya_boleh_menetapkan_nilai_final';
  end if;

  -- Only validators finalise values; the stamp is taken from the session, not from the client.
  if new.nilai_final is not null and
     (tg_op = 'INSERT' or new.nilai_final is distinct from old.nilai_final) then
    if uid is not null and not coalesce(peran in ('validator','admin'), false) then
      raise exception 'hanya_validator_boleh_menetapkan_nilai_final';
    end if;
    new.validator := coalesce(uid, new.validator);
    new.tanggal_validasi := now();
  end if;

  -- Changing the basis of a value after validation voids that validation.
  if tg_op = 'UPDATE' and old.nilai_final is not null and new.nilai_final is not distinct from old.nilai_final
     and (new.nilai_awal is distinct from old.nilai_awal or new.basis_penilaian is distinct from old.basis_penilaian
          or new.nilai_min is distinct from old.nilai_min or new.nilai_max is distinct from old.nilai_max
          or new.keputusan is distinct from old.keputusan) then
    new.nilai_final := null; new.validator := null; new.tanggal_validasi := null;
  end if;
  return new;
end $$;

drop trigger if exists komponen_guard_trg on komponen_kerugian;
create trigger komponen_guard_trg before insert or update on komponen_kerugian
  for each row execute function komponen_guard();
drop trigger if exists komponen_touch_trg on komponen_kerugian;
create trigger komponen_touch_trg before update on komponen_kerugian
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------- audit trail
create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  j_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  j_ref jsonb := coalesce(j_new, j_old);
  diff_old jsonb;
  diff_new jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, value), jsonb_object_agg(key, j_old->key) into diff_new, diff_old
      from jsonb_each(j_new) where key <> 'updated_at' and j_new->key is distinct from j_old->key;
    if diff_new is null then return null; end if;
  else
    diff_new := j_new; diff_old := j_old;
  end if;

  insert into audit_log (tabel, record_id, aksi, user_id, nilai_lama, nilai_baru, ref_versi_id)
  values (tg_table_name, (j_ref->>'id')::uuid, tg_op, auth.uid(), diff_old, diff_new,
          coalesce((j_ref->>'ref_versi_id')::uuid, (j_ref->>'versi_id')::uuid,
                   case when tg_table_name = 'ref_versi' then (j_ref->>'id')::uuid end,
                   active_ref_versi()));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['kejadian','komponen_kerugian','foto_bukti','profiles','ref_versi',
      'ref_harga_satuan','ref_depresiasi','ref_kategori_kerusakan','ref_aturan_taksiran'] loop
    execute format('drop trigger if exists audit_%1$s_trg on %1$I', t);
    execute format('create trigger audit_%1$s_trg after insert or update or delete on %1$I
                    for each row execute function audit_row()', t);
  end loop;
end $$;
