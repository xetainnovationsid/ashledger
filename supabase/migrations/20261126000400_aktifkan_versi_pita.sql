-- aktifkan_versi now requires the five damage bands. Idempotent (create or replace).
-- Replaces the function from 20261125000600_ref_versioning.sql without editing that file.
create or replace function aktifkan_versi(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  masalah text[] := '{}';
begin
  if not app_has_role('admin') then raise exception 'peran_tidak_diizinkan'; end if;
  if not exists (select 1 from ref_versi where id = p_id) then raise exception 'versi_tidak_ditemukan'; end if;
  if (select count(*) from ref_harga_satuan where versi_id = p_id) = 0 then masalah := array_append(masalah, 'harga_satuan_kosong'::text); end if;
  if (select count(*) from ref_depresiasi where versi_id = p_id) = 0 then masalah := array_append(masalah, 'depresiasi_kosong'::text); end if;
  if (select count(distinct tingkat) from ref_kategori_kerusakan
       where versi_id = p_id and tingkat in ('tidak_ada','terdampak','ringan','berat','hancur')) < 5 then
    masalah := array_append(masalah, 'pita_kerusakan_tidak_lengkap'::text);
  end if;
  if (select count(distinct jenis_objek) from ref_aturan_taksiran where versi_id = p_id) < 9 then masalah := array_append(masalah, 'aturan_taksiran_tidak_lengkap'::text); end if;
  if array_length(masalah, 1) > 0 then raise exception 'versi_tidak_lengkap: %', array_to_string(masalah, ', '); end if;

  update ref_versi set aktif = false where aktif and id <> p_id;
  update ref_versi set aktif = true where id = p_id;
end $$;

grant execute on function aktifkan_versi(uuid) to authenticated;
