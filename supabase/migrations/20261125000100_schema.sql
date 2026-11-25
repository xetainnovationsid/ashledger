-- Ashledger schema (Postgres, Supabase-compatible). Idempotent.
-- Money is stored as integer rupiah (bigint). Ratios are stored as basis points (10000 = 100%).

do $$ begin create type app_role as enum ('petugas','validator','pimpinan','admin');
exception when duplicate_object then null; end $$;
do $$ begin create type status_kejadian as enum ('draft','diajukan','divalidasi','dikembalikan','ditutup');
exception when duplicate_object then null; end $$;
do $$ begin create type jenis_objek as enum (
  'bangunan_perumahan','bangunan_industri','bangunan_umum_dagang',
  'kendaraan_roda_kurang_4','kendaraan_roda_4','kendaraan_roda_lebih_4',
  'non_bangunan_alang_alang','non_bangunan_sampah','non_bangunan_lain_lain');
exception when duplicate_object then null; end $$;
do $$ begin create type penyebab_kebakaran as enum ('api_terbuka','listrik','api_mekanik','dalam_penyelidikan','lainnya');
exception when duplicate_object then null; end $$;
do $$ begin create type basis_penilaian as enum (
  'verifikasi_lapangan','dokumen_pemilik','data_asuransi','penilai_independen','taksiran_cepat','keterangan_pemilik');
exception when duplicate_object then null; end $$;
do $$ begin create type kategori_aset as enum ('bangunan','isi_bangunan','kendaraan','mesin','stok','lahan','sampah','lainnya');
exception when duplicate_object then null; end $$;
do $$ begin create type keputusan_taksir as enum ('ditaksir','tidak_ditaksir');
exception when duplicate_object then null; end $$;
do $$ begin create type tingkat_kerusakan as enum ('ringan','sedang','berat','hangus_total');
exception when duplicate_object then null; end $$;
do $$ begin create type status_verifikasi as enum ('keterangan_pemilik','terverifikasi');
exception when duplicate_object then null; end $$;
do $$ begin create type status_referensi as enum ('perlu_divalidasi','tervalidasi');
exception when duplicate_object then null; end $$;
do $$ begin create type kewajiban_taksir as enum ('wajib','opsional','tidak_ditaksir');
exception when duplicate_object then null; end $$;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null default '',
  role app_role not null default 'petugas',
  created_at timestamptz not null default now()
);

-- Reference data (admin-managed, versioned). Every number is editable and labelled with its source/status.
create table if not exists ref_versi (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  sumber text not null default '',
  catatan text not null default '',
  status status_referensi not null default 'perlu_divalidasi',
  aktif boolean not null default false,
  dibuat_oleh uuid references profiles(id),
  created_at timestamptz not null default now()
);
create unique index if not exists ref_versi_satu_aktif on ref_versi (aktif) where aktif;

create table if not exists ref_harga_satuan (
  id uuid primary key default gen_random_uuid(),
  versi_id uuid not null references ref_versi(id) on delete cascade,
  kelas_bangunan text not null,
  harga_per_m2 bigint not null check (harga_per_m2 >= 0),
  sumber text not null default '',
  status status_referensi not null default 'perlu_divalidasi',
  unique (versi_id, kelas_bangunan)
);

create table if not exists ref_depresiasi (
  id uuid primary key default gen_random_uuid(),
  versi_id uuid not null references ref_versi(id) on delete cascade,
  umur_min int not null check (umur_min >= 0),
  umur_max int check (umur_max is null or umur_max >= umur_min),
  faktor_bp int not null check (faktor_bp between 0 and 10000),
  sumber text not null default '',
  status status_referensi not null default 'perlu_divalidasi',
  unique (versi_id, umur_min)
);

create table if not exists ref_kategori_kerusakan (
  id uuid primary key default gen_random_uuid(),
  versi_id uuid not null references ref_versi(id) on delete cascade,
  tingkat tingkat_kerusakan not null,
  persen_min_bp int not null check (persen_min_bp between 0 and 10000),
  persen_tengah_bp int not null check (persen_tengah_bp between 0 and 10000),
  persen_max_bp int not null check (persen_max_bp between 0 and 10000),
  deskripsi text not null default '',
  sumber text not null default '',
  status status_referensi not null default 'perlu_divalidasi',
  unique (versi_id, tingkat),
  check (persen_min_bp <= persen_tengah_bp and persen_tengah_bp <= persen_max_bp)
);

create table if not exists ref_aturan_taksiran (
  id uuid primary key default gen_random_uuid(),
  versi_id uuid not null references ref_versi(id) on delete cascade,
  jenis_objek jenis_objek not null,
  kewajiban kewajiban_taksir not null,
  alasan text not null default '',
  status status_referensi not null default 'perlu_divalidasi',
  unique (versi_id, jenis_objek),
  check (kewajiban <> 'tidak_ditaksir' or length(trim(alasan)) > 0)
);

create table if not exists kejadian (
  id uuid primary key default gen_random_uuid(),
  kode text unique,
  tanggal date not null,
  jam time,
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  alamat text not null default '',
  kecamatan text not null default '',
  jenis_objek jenis_objek not null,
  penyebab penyebab_kebakaran,
  luas_terdampak_m2 numeric(12,2) check (luas_terdampak_m2 is null or luas_terdampak_m2 >= 0),
  korban_luka int not null default 0 check (korban_luka >= 0),
  korban_meninggal int not null default 0 check (korban_meninggal >= 0),
  nilai_aset_diselamatkan bigint check (nilai_aset_diselamatkan is null or nilai_aset_diselamatkan >= 0),
  -- A blank required field must be a recorded decision: { "<column>": "<reason>" }.
  kolom_tidak_diisi jsonb not null default '{}'::jsonb,
  status status_kejadian not null default 'draft',
  catatan_pengembalian text,
  pendataan_berlanjut boolean not null default false,
  tindak_lanjut_tanggal date,
  is_dummy boolean not null default false,
  ref_versi_id uuid references ref_versi(id),
  dibuat_oleh uuid references profiles(id),
  ditutup_pada timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not pendataan_berlanjut or tindak_lanjut_tanggal is not null)
);
create index if not exists kejadian_tanggal_idx on kejadian (tanggal);
create index if not exists kejadian_status_idx on kejadian (status);

create table if not exists komponen_kerugian (
  id uuid primary key default gen_random_uuid(),
  kejadian_id uuid not null references kejadian(id) on delete cascade,
  kategori kategori_aset not null,
  deskripsi text not null default '',
  keputusan keputusan_taksir not null default 'ditaksir',
  alasan_tidak_ditaksir text,
  basis_penilaian basis_penilaian,
  nilai_awal bigint check (nilai_awal is null or nilai_awal >= 0),
  nilai_min bigint check (nilai_min is null or nilai_min >= 0),
  nilai_max bigint check (nilai_max is null or nilai_max >= 0),
  nilai_final bigint check (nilai_final is null or nilai_final >= 0),
  rincian jsonb not null default '{}'::jsonb,
  alasan_revisi text,
  penilai uuid references profiles(id),
  tanggal_penilaian date,
  validator uuid references profiles(id),
  tanggal_validasi timestamptz,
  sumber_pembanding text,
  nilai_pembanding bigint check (nilai_pembanding is null or nilai_pembanding >= 0),
  status_verifikasi status_verifikasi not null default 'keterangan_pemilik',
  taksir_cepat boolean not null default false,
  ref_versi_id uuid references ref_versi(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A valuation always carries its basis, initial value and assessor; a gap is a recorded decision.
  constraint komponen_ditaksir_lengkap check (
    keputusan <> 'ditaksir'
    or (basis_penilaian is not null and nilai_awal is not null and penilai is not null)),
  constraint komponen_tidak_ditaksir_alasan check (
    keputusan <> 'tidak_ditaksir' or length(trim(coalesce(alasan_tidak_ditaksir,''))) > 0),
  constraint komponen_revisi_beralasan check (
    nilai_final is null or nilai_awal is null or nilai_final = nilai_awal
    or length(trim(coalesce(alasan_revisi,''))) > 0),
  constraint komponen_final_butuh_validator check (
    nilai_final is null or (validator is not null and tanggal_validasi is not null)),
  constraint komponen_validator_bukan_penilai check (validator is null or validator is distinct from penilai)
);
create index if not exists komponen_kejadian_idx on komponen_kerugian (kejadian_id);

create table if not exists foto_bukti (
  id uuid primary key default gen_random_uuid(),
  kejadian_id uuid not null references kejadian(id) on delete cascade,
  komponen_id uuid references komponen_kerugian(id) on delete set null,
  storage_path text not null,
  keterangan text not null default '',
  diunggah_oleh uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists komentar_validasi (
  id uuid primary key default gen_random_uuid(),
  kejadian_id uuid not null references kejadian(id) on delete cascade,
  penulis uuid references profiles(id),
  isi text not null check (length(trim(isi)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  tabel text not null,
  record_id uuid,
  aksi text not null,
  user_id uuid,
  waktu timestamptz not null default now(),
  nilai_lama jsonb,
  nilai_baru jsonb,
  ref_versi_id uuid
);
create index if not exists audit_log_record_idx on audit_log (tabel, record_id);

-- Monthly baseline statistics imported from data/*.csv (not per-incident data).
create table if not exists statistik_bulanan (
  tahun int not null,
  bulan int not null check (bulan between 1 and 12),
  periode text not null,
  objek_bangunan_perumahan int not null,
  objek_bangunan_industri int not null,
  objek_bangunan_umum_dagang int not null,
  objek_kendaraan_roda_kurang_4 int not null,
  objek_kendaraan_roda_4 int not null,
  objek_kendaraan_roda_lebih_4 int not null,
  objek_non_bangunan_alang_alang int not null,
  objek_non_bangunan_sampah int not null,
  objek_non_bangunan_lain_lain int not null,
  penyebab_api_terbuka int not null,
  penyebab_listrik int not null,
  penyebab_api_mekanik int not null,
  penyebab_dalam_penyelidikan int not null,
  luas_bangunan bigint not null,
  korban_luka int not null,
  korban_meninggal int not null,
  taksiran_kerugian bigint not null,
  primary key (tahun, bulan)
);
