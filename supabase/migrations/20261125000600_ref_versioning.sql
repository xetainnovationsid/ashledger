-- Reference data versioning: a version is editable until it is activated, then locked. Idempotent.
-- Every valuation names the version it used, so a locked version must never change underneath old records.

alter table ref_versi add column if not exists terkunci boolean not null default false;
update ref_versi set terkunci = true where aktif and not terkunci;

create or replace function ref_versi_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.terkunci then raise exception 'versi_terkunci'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and old.terkunci
     and (new.label is distinct from old.label or new.sumber is distinct from old.sumber
          or new.catatan is distinct from old.catatan or new.status is distinct from old.status) then
    raise exception 'versi_terkunci';
  end if;
  -- Becoming active locks the version.
  if new.aktif and (tg_op = 'INSERT' or not old.aktif) then new.terkunci := true; end if;
  return new;
end $$;

drop trigger if exists ref_versi_guard_trg on ref_versi;
create trigger ref_versi_guard_trg before insert or update or delete on ref_versi
  for each row execute function ref_versi_guard();

create or replace function ref_child_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  vid uuid := case when tg_op = 'DELETE' then old.versi_id else new.versi_id end;
begin
  if exists (select 1 from ref_versi where id = vid and terkunci) then raise exception 'versi_terkunci'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

do $$
declare t text;
begin
  foreach t in array array['ref_harga_satuan','ref_depresiasi','ref_kategori_kerusakan','ref_aturan_taksiran'] loop
    execute format('drop trigger if exists %1$s_guard_trg on %1$I', t);
    execute format('create trigger %1$s_guard_trg before insert or update or delete on %1$I
                    for each row execute function ref_child_guard()', t);
  end loop;
end $$;

-- Activates a version after checking it is complete. Admin only; the previous version stays for old records.
create or replace function aktifkan_versi(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  masalah text[] := '{}';
begin
  if not app_has_role('admin') then raise exception 'peran_tidak_diizinkan'; end if;
  if not exists (select 1 from ref_versi where id = p_id) then raise exception 'versi_tidak_ditemukan'; end if;
  if (select count(*) from ref_harga_satuan where versi_id = p_id) = 0 then masalah := array_append(masalah, 'harga_satuan_kosong'::text); end if;
  if (select count(*) from ref_depresiasi where versi_id = p_id) = 0 then masalah := array_append(masalah, 'depresiasi_kosong'::text); end if;
  if (select count(distinct tingkat) from ref_kategori_kerusakan where versi_id = p_id) < 4 then masalah := array_append(masalah, 'kategori_kerusakan_tidak_lengkap'::text); end if;
  if (select count(distinct jenis_objek) from ref_aturan_taksiran where versi_id = p_id) < 9 then masalah := array_append(masalah, 'aturan_taksiran_tidak_lengkap'::text); end if;
  if array_length(masalah, 1) > 0 then raise exception 'versi_tidak_lengkap: %', array_to_string(masalah, ', '); end if;

  update ref_versi set aktif = false where aktif and id <> p_id;
  update ref_versi set aktif = true where id = p_id;
end $$;

grant execute on function aktifkan_versi(uuid) to authenticated;
