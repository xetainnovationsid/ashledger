-- New reference version with percentage damage bands. Idempotent.
-- The previous version is locked and stays as it was, so records assessed with it never change.
-- IMPORTANT: every number is an ILLUSTRATIVE WORKING DRAFT (not an official standard) and is flagged for validation.
--   Band            min     mid (default)   max
--   tidak_ada        0%         0%           0%
--   terdampak        0%         5%          10%
--   ringan          10%        17,5%        25%
--   berat           25%        37,5%        50%
--   hancur          50%        75%         100%
-- The officer may type a percentage inside the chosen band; the band mid is the default.
do $$
declare
  nv uuid;
  src uuid;
  v_sumber constant text := 'Contoh ilustrasi, bukan tarif/standar resmi. Perlu divalidasi DPKP.';
  v_label constant text := 'Draf pita kerusakan (placeholder)';
begin
  if exists (select 1 from ref_versi where label = v_label) then
    return;
  end if;

  -- Copy prices, depreciation and rules from the original placeholder version (or the active one if it is gone).
  select id into src from ref_versi where label = 'Draf awal (placeholder)';
  if src is null then select id into src from ref_versi where aktif limit 1; end if;

  insert into ref_versi (label, sumber, catatan, status, aktif)
  values (v_label, v_sumber,
          'Pita persentase kerusakan; nilai contoh untuk uji coba. Ganti dengan data yang divalidasi DPKP.', 'perlu_divalidasi', false)
  returning id into nv;

  if src is not null then
    insert into ref_harga_satuan (versi_id, kelas_bangunan, harga_per_m2, sumber, status)
      select nv, kelas_bangunan, harga_per_m2, sumber, status from ref_harga_satuan where versi_id = src;
    insert into ref_depresiasi (versi_id, umur_min, umur_max, faktor_bp, sumber, status)
      select nv, umur_min, umur_max, faktor_bp, sumber, status from ref_depresiasi where versi_id = src;
    insert into ref_aturan_taksiran (versi_id, jenis_objek, kewajiban, alasan, status)
      select nv, jenis_objek, kewajiban, alasan, status from ref_aturan_taksiran where versi_id = src;
  end if;

  insert into ref_kategori_kerusakan (versi_id, tingkat, persen_min_bp, persen_tengah_bp, persen_max_bp, deskripsi, sumber) values
    (nv, 'tidak_ada', 0, 0, 0, 'Tidak ada kerusakan; hanya dicatat agar kondisi aset yang utuh tetap terdokumentasi.', v_sumber),
    (nv, 'terdampak', 0, 500, 1000, 'Terkena asap, panas, atau air pemadaman; tidak tampak kerusakan pada struktur atau bahan.', v_sumber),
    (nv, 'ringan', 1000, 1750, 2500, 'Kerusakan terbatas: noda asap, sebagian finishing; struktur utuh.', v_sumber),
    (nv, 'berat', 2500, 3750, 5000, 'Sebagian dinding, plafon, atau atap rusak; struktur utama terdampak namun masih berdiri.', v_sumber),
    (nv, 'hancur', 5000, 7500, 10000, 'Sebagian besar bagian hangus, runtuh, atau tidak dapat dipakai lagi.', v_sumber);

  -- Activation locks the new version (see ref_versi_guard) and makes it the one used for new assessments.
  update ref_versi set aktif = false where aktif;
  update ref_versi set aktif = true where id = nv;
end $$;
