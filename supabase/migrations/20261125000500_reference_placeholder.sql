-- Placeholder reference data so the app is usable before DPKP supplies real values.
-- IMPORTANT: every number below is an ILLUSTRATIVE WORKING DRAFT. It is NOT an official standard or
-- government tariff. All rows are flagged 'perlu_divalidasi' and are meant to be edited by an admin.
-- Idempotent: re-running does not overwrite values an admin has changed.
do $$
declare
  v uuid;
  v_sumber constant text := 'Contoh ilustrasi, bukan tarif/standar resmi. Perlu divalidasi DPKP.';
begin
  -- Seed once. Created inactive so its rows can be inserted; activation (last step) locks the version.
  if exists (select 1 from ref_versi where label = 'Draf awal (placeholder)') then
    return;
  end if;
  insert into ref_versi (label, sumber, catatan, status, aktif)
  values ('Draf awal (placeholder)', v_sumber,
          'Nilai contoh untuk uji coba aplikasi. Ganti dengan data yang divalidasi DPKP.', 'perlu_divalidasi', false)
  returning id into v;

  insert into ref_harga_satuan (versi_id, kelas_bangunan, harga_per_m2, sumber) values
    (v, 'Hunian sederhana', 2000000, v_sumber),
    (v, 'Hunian menengah', 3500000, v_sumber),
    (v, 'Hunian mewah', 5500000, v_sumber),
    (v, 'Komersial / ruko', 4000000, v_sumber),
    (v, 'Industri / gudang', 3000000, v_sumber)
  on conflict (versi_id, kelas_bangunan) do nothing;

  insert into ref_depresiasi (versi_id, umur_min, umur_max, faktor_bp, sumber) values
    (v, 0, 5, 9500, v_sumber),
    (v, 6, 15, 8500, v_sumber),
    (v, 16, 30, 7000, v_sumber),
    (v, 31, null, 5500, v_sumber)
  on conflict (versi_id, umur_min) do nothing;

  insert into ref_kategori_kerusakan (versi_id, tingkat, persen_min_bp, persen_tengah_bp, persen_max_bp, deskripsi, sumber) values
    (v, 'ringan', 0, 1250, 2500, 'Kerusakan terbatas: noda asap, sebagian finishing; struktur utuh.', v_sumber),
    (v, 'sedang', 2500, 3750, 5000, 'Sebagian dinding, plafon, atau atap rusak; struktur utama masih berdiri.', v_sumber),
    (v, 'berat', 5000, 6500, 8000, 'Struktur utama terdampak; sebagian besar bagian perlu dibangun ulang.', v_sumber),
    (v, 'hangus_total', 8000, 9500, 10000, 'Hampir seluruh bagian hangus atau runtuh.', v_sumber)
  on conflict (versi_id, tingkat) do nothing;

  insert into ref_aturan_taksiran (versi_id, jenis_objek, kewajiban, alasan) values
    (v, 'bangunan_perumahan', 'wajib', ''),
    (v, 'bangunan_industri', 'wajib', ''),
    (v, 'bangunan_umum_dagang', 'wajib', ''),
    (v, 'kendaraan_roda_kurang_4', 'wajib', ''),
    (v, 'kendaraan_roda_4', 'wajib', ''),
    (v, 'kendaraan_roda_lebih_4', 'wajib', ''),
    (v, 'non_bangunan_alang_alang', 'opsional', ''),
    (v, 'non_bangunan_sampah', 'opsional', ''),
    (v, 'non_bangunan_lain_lain', 'opsional', '')
  on conflict (versi_id, jenis_objek) do nothing;

  update ref_versi set aktif = true where id = v and not exists (select 1 from ref_versi where aktif);
end $$;
