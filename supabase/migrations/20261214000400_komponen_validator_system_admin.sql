-- Replace table-level check constraint `komponen_validator_bukan_penilai` with a trigger check in
-- `komponen_guard()` so `system_admin` can validate and finalize their own assessments while
-- preserving assessor/validator separation for all other roles.

alter table public.komponen_kerugian drop constraint if exists komponen_validator_bukan_penilai;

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

  -- Separation of duties: validator must differ from assessor, except for system_admin.
  if new.validator is not null and new.penilai is not null and new.validator = new.penilai
     and peran is distinct from 'system_admin' then
    raise exception 'validator_sama_dengan_penilai';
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
