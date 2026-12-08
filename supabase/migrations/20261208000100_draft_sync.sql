-- Draft sync, revision checks, and audit privacy. Idempotent.

alter table kejadian
  add column if not exists sync_revision bigint not null default 0;

do $$ begin
  alter table kejadian add constraint kejadian_sync_revision_nonnegative check (sync_revision >= 0);
exception when duplicate_object then null;
end $$;

create table if not exists draft_sync_requests (
  request_id uuid primary key,
  kejadian_id uuid not null references kejadian(id) on delete cascade,
  user_id uuid not null references profiles(id),
  accepted_revision bigint not null check (accepted_revision >= 0),
  created_at timestamptz not null default now()
);

alter table draft_sync_requests enable row level security;
drop policy if exists draft_sync_requests_select_owner on draft_sync_requests;
create policy draft_sync_requests_select_owner on draft_sync_requests for select to authenticated
  using (user_id = auth.uid() and kejadian_dapat_dilihat(kejadian_id));
drop policy if exists draft_sync_requests_insert_owner on draft_sync_requests;
create policy draft_sync_requests_insert_owner on draft_sync_requests for insert to authenticated
  with check (user_id = auth.uid() and kejadian_dapat_diubah(kejadian_id));
grant select, insert on draft_sync_requests to authenticated;

create or replace function audit_redact_json(p_value jsonb) returns jsonb
language plpgsql immutable set search_path = pg_catalog, public as $$
declare
  result jsonb;
  entry record;
  normalized_key text;
begin
  if p_value is null then return null; end if;

  case jsonb_typeof(p_value)
    when 'object' then
      result := '{}'::jsonb;
      for entry in select key, value from jsonb_each(p_value) loop
        normalized_key := lower(entry.key);
        if normalized_key = any(array[
          'alamat', 'lat', 'lng', 'catatan_kerugian_tidak_langsung', 'catatantidaklangsung',
          'catatan_pengembalian', 'catatanpengembalian', 'kolom_tidak_diisi', 'kolomtidakdiisi',
          'keterangan', 'deskripsi', 'isi', 'alasan_tidak_ditaksir', 'alasantidakditaksir',
          'alasan_revisi', 'alasanrevisi', 'sumber_pembanding', 'sumberpembanding'
        ]) then
          result := result || jsonb_build_object(entry.key, '[disamarkan]');
        else
          result := result || jsonb_build_object(entry.key, audit_redact_json(entry.value));
        end if;
      end loop;
      return result;
    when 'array' then
      select coalesce(jsonb_agg(audit_redact_json(value)), '[]'::jsonb)
        into result from jsonb_array_elements(p_value);
      return result;
    else
      return p_value;
  end case;
end $$;

-- Sanitize historical audit entries once, as well as future entries in audit_row().
update audit_log
   set nilai_lama = audit_redact_json(nilai_lama),
       nilai_baru = audit_redact_json(nilai_baru)
 where nilai_lama is not null or nilai_baru is not null;

create or replace function kejadian_dapat_diubah(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from kejadian k
    where k.id = p_id and (
      (k.dibuat_oleh = auth.uid() and k.status in ('draft','dikembalikan') and app_has_role('petugas','admin'))
      or (app_has_role('admin') and k.status not in ('draft','ditutup'))
    ))
$$;

create or replace function kejadian_dapat_dilihat(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from kejadian k
    where k.id = p_id and (
      k.dibuat_oleh = auth.uid()
      or (k.status <> 'draft' and app_has_role('validator','pimpinan','admin'))
    ))
$$;

drop policy if exists kejadian_select on kejadian;
create policy kejadian_select on kejadian for select to authenticated
  using (kejadian_dapat_dilihat(id));

drop policy if exists kejadian_update on kejadian;
create policy kejadian_update on kejadian for update to authenticated
  using (kejadian_dapat_diubah(id) or kejadian_dapat_ditinjau(id))
  with check (kejadian_dapat_diubah(id) or app_has_role('validator'));

drop policy if exists kejadian_delete on kejadian;
create policy kejadian_delete on kejadian for delete to authenticated
  using (
    (dibuat_oleh = auth.uid() and status = 'draft' and app_has_role('petugas','admin'))
    or (app_has_role('admin') and status not in ('draft','ditutup'))
  );

create or replace function kejadian_sync_revision() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.sync_revision := old.sync_revision + 1;
  else
    new.sync_revision := 0;
  end if;
  return new;
end $$;

drop trigger if exists kejadian_sync_revision_trg on kejadian;
create trigger kejadian_sync_revision_trg before insert or update on kejadian
  for each row execute function kejadian_sync_revision();

create or replace function reject_transition_to_draft() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'draft' and old.status <> 'draft' then
    raise exception 'transisi_ke_draft_tidak_valid';
  end if;
  return new;
end $$;

drop trigger if exists reject_transition_to_draft_trg on kejadian;
drop trigger if exists a_reject_transition_to_draft_trg on kejadian;
create trigger a_reject_transition_to_draft_trg before update on kejadian
  for each row execute function reject_transition_to_draft();

create or replace function component_sync_revision() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  parent_id uuid;
begin
  parent_id := case when tg_op = 'DELETE' then old.kejadian_id else new.kejadian_id end;
  update kejadian set sync_revision = sync_revision + 1 where id = parent_id and status = 'draft';
  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger if exists komponen_sync_revision_trg on komponen_kerugian;
create trigger komponen_sync_revision_trg after insert or update or delete on komponen_kerugian
  for each row execute function component_sync_revision();

create or replace function sync_draft(
  p_kejadian jsonb,
  p_komponen jsonb,
  p_expected_revision bigint,
  p_request_id uuid
) returns bigint
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  current_user_id uuid := auth.uid();
  incident_id uuid;
  existing kejadian%rowtype;
  next_row kejadian%rowtype;
  component komponen_kerugian%rowtype;
  request_row draft_sync_requests%rowtype;
  component_json jsonb;
  current_revision bigint;
begin
  if current_user_id is null or not app_has_role('petugas','admin') then
    raise exception 'draft_sync_forbidden' using errcode = '42501';
  end if;
  if p_kejadian is null or p_komponen is null or jsonb_typeof(p_komponen) <> 'array' or p_request_id is null then
    raise exception 'draft_sync_invalid_payload' using errcode = '22023';
  end if;

  incident_id := (p_kejadian->>'id')::uuid;
  if incident_id is null or p_kejadian->>'status' <> 'draft'
     or p_kejadian->>'dibuat_oleh' <> current_user_id::text then
    raise exception 'draft_sync_owner_or_status_invalid' using errcode = '42501';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'draft_sync_revision_invalid' using errcode = '22023';
  end if;

  select * into existing from kejadian where id = incident_id;
  if found then
    if existing.dibuat_oleh is distinct from current_user_id then
      raise exception 'draft_sync_forbidden' using errcode = '42501';
    end if;
    if existing.status <> 'draft' then
      raise exception 'draft_sync_not_draft' using errcode = '22023';
    end if;
    select * into existing from kejadian where id = incident_id for update;
    if not found then
      raise exception 'draft_sync_not_draft' using errcode = '22023';
    end if;

    select * into request_row from draft_sync_requests where request_id = p_request_id;
    if found then
      if request_row.user_id is distinct from current_user_id or request_row.kejadian_id is distinct from incident_id then
        raise exception 'draft_sync_request_reused' using errcode = '22023';
      end if;
      if existing.sync_revision <> request_row.accepted_revision then
        raise exception 'draft_revision_conflict' using errcode = '40001';
      end if;
      return existing.sync_revision;
    end if;

    if existing.sync_revision <> p_expected_revision then
      raise exception 'draft_revision_conflict' using errcode = '40001';
    end if;

    next_row := jsonb_populate_record(existing, p_kejadian);
    next_row.id := incident_id;
    next_row.dibuat_oleh := current_user_id;
    next_row.status := 'draft';
    next_row.sync_revision := existing.sync_revision;
    next_row.created_at := existing.created_at;
    next_row.updated_at := existing.updated_at;
    next_row.ref_versi_id := existing.ref_versi_id;
    next_row.ditutup_pada := existing.ditutup_pada;
    next_row.kode := existing.kode;
    update kejadian set
      tanggal = next_row.tanggal, jam = next_row.jam, lat = next_row.lat, lng = next_row.lng,
      alamat = next_row.alamat, kecamatan = next_row.kecamatan, jenis_objek = next_row.jenis_objek,
      penyebab = next_row.penyebab, luas_terdampak_m2 = next_row.luas_terdampak_m2,
      korban_luka = next_row.korban_luka, korban_meninggal = next_row.korban_meninggal,
      nilai_aset_diselamatkan = next_row.nilai_aset_diselamatkan,
      kolom_tidak_diisi = next_row.kolom_tidak_diisi, catatan_pengembalian = next_row.catatan_pengembalian,
      pendataan_berlanjut = next_row.pendataan_berlanjut, tindak_lanjut_tanggal = next_row.tindak_lanjut_tanggal,
      is_dummy = next_row.is_dummy, meta = next_row.meta,
      catatan_kerugian_tidak_langsung = next_row.catatan_kerugian_tidak_langsung
    where id = incident_id;
  else
    if p_expected_revision <> 0 then
      raise exception 'draft_revision_conflict' using errcode = '40001';
    end if;
    next_row := jsonb_populate_record(null::kejadian, p_kejadian);
    next_row.id := incident_id;
    next_row.dibuat_oleh := current_user_id;
    next_row.status := 'draft';
    insert into kejadian (
      id, tanggal, jam, lat, lng, alamat, kecamatan, jenis_objek, penyebab, luas_terdampak_m2,
      korban_luka, korban_meninggal, nilai_aset_diselamatkan, kolom_tidak_diisi, status,
      catatan_pengembalian, pendataan_berlanjut, tindak_lanjut_tanggal, is_dummy,
      catatan_kerugian_tidak_langsung, meta, dibuat_oleh
    ) values (
      next_row.id, next_row.tanggal, next_row.jam, next_row.lat, next_row.lng, next_row.alamat,
      next_row.kecamatan, next_row.jenis_objek, next_row.penyebab, next_row.luas_terdampak_m2,
      next_row.korban_luka, next_row.korban_meninggal, next_row.nilai_aset_diselamatkan,
      coalesce(next_row.kolom_tidak_diisi, '{}'::jsonb), 'draft', next_row.catatan_pengembalian,
      coalesce(next_row.pendataan_berlanjut, false), next_row.tindak_lanjut_tanggal,
      coalesce(next_row.is_dummy, false), coalesce(next_row.catatan_kerugian_tidak_langsung, ''),
      coalesce(next_row.meta, '{}'::jsonb), current_user_id
    );
  end if;

  for component_json in select value from jsonb_array_elements(p_komponen) loop
    component := jsonb_populate_record(null::komponen_kerugian, component_json);
    if component.id is null or component.kejadian_id is distinct from incident_id then
      raise exception 'draft_sync_component_parent_invalid' using errcode = '22023';
    end if;
    if exists (select 1 from komponen_kerugian c where c.id = component.id and c.kejadian_id <> incident_id) then
      raise exception 'draft_sync_component_id_conflict' using errcode = '22023';
    end if;
    insert into komponen_kerugian (
      id, kejadian_id, kategori, deskripsi, keputusan, alasan_tidak_ditaksir, basis_penilaian,
      nilai_awal, nilai_min, nilai_max, nilai_sebelum_kejadian, nilai_sebelum_manual,
      penilai, sumber_pembanding, nilai_pembanding, status_verifikasi, taksir_cepat, rincian
    ) values (
      component.id, incident_id, component.kategori, component.deskripsi, component.keputusan,
      component.alasan_tidak_ditaksir, component.basis_penilaian, component.nilai_awal,
      component.nilai_min, component.nilai_max, component.nilai_sebelum_kejadian,
      coalesce(component.nilai_sebelum_manual, false), component.penilai, component.sumber_pembanding,
      component.nilai_pembanding, coalesce(component.status_verifikasi, 'keterangan_pemilik'),
      coalesce(component.taksir_cepat, false), coalesce(component.rincian, '{}'::jsonb)
    ) on conflict (id) do update set
      kategori = excluded.kategori, deskripsi = excluded.deskripsi, keputusan = excluded.keputusan,
      alasan_tidak_ditaksir = excluded.alasan_tidak_ditaksir, basis_penilaian = excluded.basis_penilaian,
      nilai_awal = excluded.nilai_awal, nilai_min = excluded.nilai_min, nilai_max = excluded.nilai_max,
      nilai_sebelum_kejadian = excluded.nilai_sebelum_kejadian,
      nilai_sebelum_manual = excluded.nilai_sebelum_manual, penilai = excluded.penilai,
      sumber_pembanding = excluded.sumber_pembanding, nilai_pembanding = excluded.nilai_pembanding,
      status_verifikasi = excluded.status_verifikasi, taksir_cepat = excluded.taksir_cepat,
      rincian = excluded.rincian;
  end loop;

  delete from komponen_kerugian c
   where c.kejadian_id = incident_id
     and not exists (
       select 1 from jsonb_array_elements(p_komponen) item
       where item->>'id' = c.id::text
     );

  select sync_revision into current_revision from kejadian where id = incident_id;
  insert into draft_sync_requests (request_id, kejadian_id, user_id, accepted_revision)
  values (p_request_id, incident_id, current_user_id, current_revision);
  return current_revision;
end $$;

revoke all on function sync_draft(jsonb, jsonb, bigint, uuid) from public;
grant execute on function sync_draft(jsonb, jsonb, bigint, uuid) to authenticated;

create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  j_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  j_ref jsonb := coalesce(j_new, j_old);
  parent_status status_kejadian;
  diff_old jsonb;
  diff_new jsonb;
  snapshot_value jsonb;
begin
  if tg_table_name = 'kejadian' then
    if tg_op = 'INSERT' and new.status = 'draft' then return null; end if;
    if tg_op = 'DELETE' and old.status = 'draft' then return null; end if;
    if tg_op = 'UPDATE' and old.status = 'draft' and new.status = 'draft' then return null; end if;

    if tg_op = 'UPDATE' and old.status = 'draft' and new.status = 'diajukan' then
      select jsonb_build_object(
        'kejadian', to_jsonb(new),
        'komponen', coalesce((
          select jsonb_agg(to_jsonb(c) order by c.id)
          from komponen_kerugian c where c.kejadian_id = new.id
        ), '[]'::jsonb),
        'foto_bukti', coalesce((
          select jsonb_agg(to_jsonb(f) order by f.id)
          from foto_bukti f where f.kejadian_id = new.id
        ), '[]'::jsonb)
      ) into snapshot_value;
      insert into audit_log (tabel, record_id, aksi, user_id, nilai_lama, nilai_baru, ref_versi_id)
      values ('kejadian', new.id, 'SUBMIT_SNAPSHOT', auth.uid(), null, audit_redact_json(snapshot_value), new.ref_versi_id);
      return null;
    end if;
  elsif tg_table_name in ('komponen_kerugian','foto_bukti') then
    if tg_op = 'DELETE' then
      select status into parent_status from kejadian where id = old.kejadian_id;
    else
      select status into parent_status from kejadian where id = new.kejadian_id;
    end if;
    if parent_status is null or parent_status = 'draft' then return null; end if;
  end if;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, value), jsonb_object_agg(key, j_old->key)
      into diff_new, diff_old
      from jsonb_each(j_new)
     where key not in ('updated_at','sync_revision') and j_new->key is distinct from j_old->key;
    if diff_new is null then return null; end if;
  else
    diff_new := j_new;
    diff_old := j_old;
  end if;

  insert into audit_log (tabel, record_id, aksi, user_id, nilai_lama, nilai_baru, ref_versi_id)
  values (tg_table_name, (j_ref->>'id')::uuid, tg_op, auth.uid(),
          audit_redact_json(diff_old), audit_redact_json(diff_new),
          coalesce((j_ref->>'ref_versi_id')::uuid, (j_ref->>'versi_id')::uuid,
                   case when tg_table_name = 'ref_versi' then (j_ref->>'id')::uuid end,
                   active_ref_versi()));
  return null;
end $$;