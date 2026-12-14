-- Market land price per kecamatan (rupiah per m²), summarised from asking prices of land listings on 99.co
-- (listings updated 20 Jun - 14 Dec 2026, collected 14 Dec 2026). Only the aggregate is stored, never the listings.
-- Cleaning before summarising: duplicate ids, listings whose stated price per m² disagrees with price / area, and
-- values outside Rp 1-100 million per m² were dropped (600 -> 560 listings). The range is the 10th to 90th percentile.
-- These are asking prices, not transactions, and the samples are small (7 to 20 per kecamatan). They only ever raise
-- the upper bound of a land value (see calcLand); NJOP stays the basis for the lower bound and the middle.
-- A kelurahan can override with its own pasar_min / pasar_max in ref_harga_tanah. Flagged "perlu divalidasi DPKP".
-- Goes into the draft version 'Harga tanah NJOP 2024 (draf)' while it is still editable. Idempotent.

create table if not exists ref_harga_tanah_pasar (
  id uuid primary key default gen_random_uuid(),
  versi_id uuid not null references ref_versi(id) on delete cascade,
  kecamatan text not null,
  jumlah_sampel int not null check (jumlah_sampel > 0),
  pasar_p10 bigint not null check (pasar_p10 >= 0),
  pasar_median bigint not null check (pasar_median >= 0),
  pasar_p90 bigint not null check (pasar_p90 >= 0),
  sumber text not null check (length(trim(sumber)) > 0),
  tanggal_data date not null,
  status status_referensi not null default 'perlu_divalidasi',
  unique (versi_id, kecamatan),
  check (pasar_p10 <= pasar_median and pasar_median <= pasar_p90)
);

drop trigger if exists ref_harga_tanah_pasar_guard_trg on ref_harga_tanah_pasar;
create trigger ref_harga_tanah_pasar_guard_trg before insert or update or delete on ref_harga_tanah_pasar
  for each row execute function ref_child_guard();

alter table ref_harga_tanah_pasar enable row level security;
drop policy if exists ref_harga_tanah_pasar_select on ref_harga_tanah_pasar;
create policy ref_harga_tanah_pasar_select on ref_harga_tanah_pasar for select to authenticated using (true);
drop policy if exists ref_harga_tanah_pasar_admin on ref_harga_tanah_pasar;
create policy ref_harga_tanah_pasar_admin on ref_harga_tanah_pasar for all to authenticated
  using (app_has_role('admin')) with check (app_has_role('admin'));

do $$
declare
  vid uuid;
  v_sumber constant text := 'Iklan tanah 99.co (listing diperbarui 20 Jun - 14 Des 2026); dibersihkan: duplikat, harga tidak konsisten, dan di luar Rp 1-100 juta/m2 dibuang';
begin
  select id into vid from ref_versi where label = 'Harga tanah NJOP 2024 (draf)' and not terkunci;
  if vid is null or exists (select 1 from ref_harga_tanah_pasar where versi_id = vid) then
    return;
  end if;

  insert into ref_harga_tanah_pasar (versi_id, kecamatan, jumlah_sampel, pasar_p10, pasar_median, pasar_p90, sumber, tanggal_data)
  select vid, d.kecamatan, d.jumlah_sampel, d.pasar_p10, d.pasar_median, d.pasar_p90, v_sumber, date '2026-12-14'
  from (values
    ('ASEM ROWO', 18, 3175000, 6441176, 9300000),
    ('BENOWO', 19, 3300000, 5000000, 10000000),
    ('BUBUTAN', 19, 10757037, 21028037, 23518518),
    ('BULAK', 19, 4700000, 9500000, 10000000),
    ('DUKUH PAKIS', 19, 8386207, 23500000, 40000000),
    ('GAYUNGAN', 16, 6253626, 9602206, 14304852),
    ('GENTENG', 19, 17333333, 25000000, 38194444),
    ('GUBENG', 18, 8535294, 13500000, 29250000),
    ('GUNUNG ANYAR', 20, 3662500, 4375000, 6028369),
    ('JAMBANGAN', 19, 5000000, 7692308, 10733334),
    ('KARANG PILANG', 20, 4450000, 9000000, 12862903),
    ('KENJERAN', 18, 5700717, 9000000, 15800000),
    ('KREMBANGAN', 7, 5446218, 8313539, 21000000),
    ('LAKARSANTRI', 19, 8066038, 16000000, 21744186),
    ('MULYOREJO', 20, 6786364, 11000000, 33000000),
    ('PABEAN CANTIKAN', 15, 5512901, 11410788, 16680000),
    ('PAKAL', 19, 3900000, 6500000, 9580000),
    ('RUNGKUT', 20, 7950000, 10000000, 23000000),
    ('SAMBIKEREP', 17, 7749007, 15000000, 19700000),
    ('SAWAHAN', 20, 7008571, 15518868, 25904255),
    ('SEMAMPIR', 16, 4472222, 5606122, 12500000),
    ('SIMOKERTO', 14, 4258729, 4906832, 7700000),
    ('SUKOLILO', 20, 10000000, 14183334, 17750000),
    ('SUKOMANUNGGAL', 17, 7197617, 12041885, 17400000),
    ('TAMBAKSARI', 20, 5477326, 8184550, 15695652),
    ('TANDES', 16, 6975000, 11000000, 13500000),
    ('TEGALSARI', 20, 23721739, 35696202, 55221339),
    ('TENGGILIS MEJOYO', 19, 7841463, 9900000, 11000000),
    ('WIYUNG', 19, 7900000, 13500000, 23600000),
    ('WONOCOLO', 19, 7380000, 9375000, 30896552),
    ('WONOKROMO', 19, 16117962, 22500000, 27060439)
  ) as d(kecamatan, jumlah_sampel, pasar_p10, pasar_median, pasar_p90);

  update ref_versi set catatan = catatan || ' Harga pasar per kecamatan (P10-P90, iklan 99.co Des 2026) hanya menaikkan batas atas.'
  where id = vid;
end $$;
