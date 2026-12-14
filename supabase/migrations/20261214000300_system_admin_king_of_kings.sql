-- Allow system_admin full override ("king of kings") across kejadian_guard and komponen_guard:
-- 1. komponen_guard now uses app_has_role('validator','admin') so system_admin/pimpinan can finalize values.
-- 2. system_admin can also edit/resolve closed records (record_sudah_ditutup bypassed for system_admin).

create or replace function kejadian_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  masalah text[];
  peran app_role := app_current_role();
  ignored text[] := array['status','catatan_pengembalian','updated_at','ditutup_pada',
                          'pendataan_berlanjut','tindak_lanjut_tanggal','sync_revision'];
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'record_baru_harus_draft'; end if;
    new.dibuat_oleh := coalesce(new.dibuat_oleh, auth.uid());
    new.ref_versi_id := coalesce(new.ref_versi_id, active_ref_versi());
    return new;
  end if;

  if old.status = 'ditutup' and peran is distinct from 'system_admin' then
    raise exception 'record_sudah_ditutup';
  end if;

  -- Validators review; they do not rewrite field data.
  if peran = 'validator' and
     (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(new)) where key <> all(ignored))
     is distinct from
     (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(old)) where key <> all(ignored)) then
    raise exception 'validator_tidak_boleh_mengubah_data_lapangan';
  end if;

  if new.status is distinct from old.status then
    if old.status = 'draft' and new.status = 'diajukan' then
      if not app_has_role('petugas','admin') then raise exception 'peran_tidak_diizinkan'; end if;
    elsif old.status = 'dikembalikan' and new.status = 'diajukan' then
      if not app_has_role('petugas','admin') then raise exception 'peran_tidak_diizinkan'; end if;
      new.catatan_pengembalian := null;
    elsif old.status in ('diajukan','divalidasi') and new.status = 'dikembalikan' then
      if not app_has_role('validator','admin') then raise exception 'peran_tidak_diizinkan'; end if;
      if length(trim(coalesce(new.catatan_pengembalian,''))) = 0 then raise exception 'komentar_pengembalian_wajib'; end if;
    elsif old.status = 'diajukan' and new.status = 'divalidasi' then
      if not app_has_role('validator','admin') then raise exception 'peran_tidak_diizinkan'; end if;
      masalah := kejadian_masalah(new.id, false);
      if array_length(masalah, 1) > 0 then raise exception 'validasi_ditolak: %', array_to_string(masalah, ', '); end if;
    elsif old.status = 'divalidasi' and new.status = 'ditutup' then
      if not app_has_role('validator','admin') then raise exception 'peran_tidak_diizinkan'; end if;
      masalah := kejadian_masalah(new.id, true);
      if array_length(masalah, 1) > 0 then raise exception 'tutup_ditolak: %', array_to_string(masalah, ', '); end if;
      new.ditutup_pada := now();
    else
      raise exception 'transisi_status_tidak_valid: % -> %', old.status, new.status;
    end if;
  end if;
  return new;
end $$;

create or replace function komponen_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  peran app_role := app_current_role();
  uid uuid := auth.uid();
  status_induk status_kejadian;
begin
  select status, coalesce(new.ref_versi_id, ref_versi_id) into status_induk, new.ref_versi_id
    from kejadian where id = new.kejadian_id;
  if status_induk = 'ditutup' and peran is distinct from 'system_admin' then
    raise exception 'record_sudah_ditutup';
  end if;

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

  -- Only validators (and admin/system_admin) finalise values; the stamp is taken from the session, not from the client.
  if new.nilai_final is not null and
     (tg_op = 'INSERT' or new.nilai_final is distinct from old.nilai_final) then
    if uid is not null and not app_has_role('validator','admin') then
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
