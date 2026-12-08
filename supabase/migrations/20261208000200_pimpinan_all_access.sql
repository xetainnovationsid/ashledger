-- Grant the pimpinan role full administrative access across RLS policies and workflow triggers.

create or replace function app_has_role(variadic roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    app_current_role() = any(roles)
    or (app_current_role() = 'pimpinan' and 'admin'::app_role = any(roles)),
    false
  )
$$;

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
