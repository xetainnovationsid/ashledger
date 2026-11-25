-- Row Level Security per role + grants. Idempotent.
-- Roles: petugas (field officer), validator, pimpinan (read-only dashboard), admin (reference data & rules).

-- Whether the current user may edit a record's field data right now.
create or replace function kejadian_dapat_diubah(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from kejadian k
    where k.id = p_id and (
      app_has_role('admin') and k.status <> 'ditutup'
      or (app_has_role('petugas') and k.dibuat_oleh = auth.uid() and k.status in ('draft','dikembalikan'))))
$$;

create or replace function kejadian_dapat_dilihat(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from kejadian k
    where k.id = p_id and (k.dibuat_oleh = auth.uid() or app_has_role('validator','pimpinan','admin')))
$$;

create or replace function kejadian_dapat_ditinjau(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from kejadian k
    where k.id = p_id and app_has_role('validator','admin') and k.status in ('diajukan','divalidasi'))
$$;

alter table profiles enable row level security;
alter table ref_versi enable row level security;
alter table ref_harga_satuan enable row level security;
alter table ref_depresiasi enable row level security;
alter table ref_kategori_kerusakan enable row level security;
alter table ref_aturan_taksiran enable row level security;
alter table kejadian enable row level security;
alter table komponen_kerugian enable row level security;
alter table foto_bukti enable row level security;
alter table komentar_validasi enable row level security;
alter table audit_log enable row level security;
alter table statistik_bulanan enable row level security;

-- profiles
drop policy if exists profiles_select on profiles;
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or app_has_role('validator','pimpinan','admin'));
drop policy if exists profiles_admin_write on profiles;
create policy profiles_admin_write on profiles for update to authenticated
  using (app_has_role('admin')) with check (app_has_role('admin'));

-- reference tables: everyone signed in reads, only admin writes
do $$
declare t text;
begin
  foreach t in array array['ref_versi','ref_harga_satuan','ref_depresiasi','ref_kategori_kerusakan','ref_aturan_taksiran'] loop
    execute format('drop policy if exists %1$s_select on %1$I', t);
    execute format('create policy %1$s_select on %1$I for select to authenticated using (true)', t);
    execute format('drop policy if exists %1$s_admin on %1$I', t);
    execute format('create policy %1$s_admin on %1$I for all to authenticated
                    using (app_has_role(''admin'')) with check (app_has_role(''admin''))', t);
  end loop;
end $$;

-- kejadian
drop policy if exists kejadian_select on kejadian;
create policy kejadian_select on kejadian for select to authenticated
  using (dibuat_oleh = auth.uid() or app_has_role('validator','pimpinan','admin'));
drop policy if exists kejadian_insert on kejadian;
create policy kejadian_insert on kejadian for insert to authenticated
  with check (app_has_role('petugas','admin') and dibuat_oleh = auth.uid());
drop policy if exists kejadian_update on kejadian;
create policy kejadian_update on kejadian for update to authenticated
  using (
    app_has_role('admin')
    or (app_has_role('petugas') and dibuat_oleh = auth.uid() and status in ('draft','dikembalikan'))
    or (app_has_role('validator') and status in ('diajukan','divalidasi')))
  with check (
    app_has_role('admin')
    or (app_has_role('petugas') and dibuat_oleh = auth.uid())
    or app_has_role('validator'));
drop policy if exists kejadian_delete on kejadian;
create policy kejadian_delete on kejadian for delete to authenticated
  using (
    (app_has_role('petugas') and dibuat_oleh = auth.uid() and status = 'draft')
    or (app_has_role('admin') and status <> 'ditutup'));

-- komponen_kerugian
drop policy if exists komponen_select on komponen_kerugian;
create policy komponen_select on komponen_kerugian for select to authenticated
  using (kejadian_dapat_dilihat(kejadian_id));
drop policy if exists komponen_insert on komponen_kerugian;
create policy komponen_insert on komponen_kerugian for insert to authenticated
  with check (kejadian_dapat_diubah(kejadian_id));
drop policy if exists komponen_update on komponen_kerugian;
create policy komponen_update on komponen_kerugian for update to authenticated
  using (kejadian_dapat_diubah(kejadian_id) or kejadian_dapat_ditinjau(kejadian_id))
  with check (kejadian_dapat_diubah(kejadian_id) or kejadian_dapat_ditinjau(kejadian_id));
drop policy if exists komponen_delete on komponen_kerugian;
create policy komponen_delete on komponen_kerugian for delete to authenticated
  using (kejadian_dapat_diubah(kejadian_id));

-- foto_bukti
drop policy if exists foto_select on foto_bukti;
create policy foto_select on foto_bukti for select to authenticated using (kejadian_dapat_dilihat(kejadian_id));
drop policy if exists foto_insert on foto_bukti;
create policy foto_insert on foto_bukti for insert to authenticated
  with check (kejadian_dapat_diubah(kejadian_id) and diunggah_oleh = auth.uid());
drop policy if exists foto_delete on foto_bukti;
create policy foto_delete on foto_bukti for delete to authenticated using (kejadian_dapat_diubah(kejadian_id));

-- komentar_validasi (append-only)
drop policy if exists komentar_select on komentar_validasi;
create policy komentar_select on komentar_validasi for select to authenticated
  using (kejadian_dapat_dilihat(kejadian_id));
drop policy if exists komentar_insert on komentar_validasi;
create policy komentar_insert on komentar_validasi for insert to authenticated
  with check (kejadian_dapat_dilihat(kejadian_id) and penulis = auth.uid());

-- audit_log: readable by reviewers, written only by the audit trigger
drop policy if exists audit_select on audit_log;
create policy audit_select on audit_log for select to authenticated
  using (app_has_role('validator','pimpinan','admin'));

-- statistik_bulanan: public aggregate statistics
drop policy if exists statistik_select on statistik_bulanan;
create policy statistik_select on statistik_bulanan for select to anon, authenticated using (true);
drop policy if exists statistik_admin on statistik_bulanan;
create policy statistik_admin on statistik_bulanan for all to authenticated
  using (app_has_role('admin')) with check (app_has_role('admin'));

-- grants (explicit, so the schema behaves the same inside and outside Supabase)
grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on audit_log from authenticated;
grant select on statistik_bulanan to anon;
