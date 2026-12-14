/**
 * Runs every migration in an in-memory Postgres (PGlite) with a stub of Supabase's auth/storage
 * schemas, then exercises RLS, the status workflow, closure rules and the audit trail.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const migrationFiles = readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

const U = {
  petugas: "00000000-0000-0000-0000-000000000001",
  petugas2: "00000000-0000-0000-0000-000000000002",
  validator: "00000000-0000-0000-0000-000000000003",
  pimpinan: "00000000-0000-0000-0000-000000000004",
  admin: "00000000-0000-0000-0000-000000000005",
};

const STUB = `
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, last_sign_in_at timestamptz, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select string_to_array(name, '/') $$;
  grant usage on schema storage to authenticated;
`;

let db: PGlite;

async function migrate(target: PGlite) {
  for (const f of migrationFiles) await target.exec(read(`migrations/${f}`));
}

/** Run a callback as a given app user (or anonymous), with RLS applied. */
async function as<T>(user: keyof typeof U | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ? U[user] : ""]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

const pick = (o: Record<string, unknown>, k: string, d: unknown) => (k in o ? o[k] : d);

async function newIncident(over: Record<string, unknown> = {}) {
  const [row] = await q<{ id: string }>(
    `insert into kejadian (tanggal, jam, lat, lng, alamat, kecamatan, jenis_objek, penyebab, luas_terdampak_m2, dibuat_oleh, is_dummy)
     values ('2026-11-01', $1, $2, $3, 'Jl. Contoh (dummy)', 'Contoh', 'bangunan_perumahan', $4, 80, $5, true) returning id`,
    [pick(over, "jam", "19:30"), pick(over, "lat", -7.25), pick(over, "lng", 112.75), pick(over, "penyebab", "listrik"), U.petugas],
  );
  return row.id;
}

/** An editable (unlocked, inactive) reference version with one price row, for tests that edit reference data. */
async function newDraftVersion(label: string): Promise<string> {
  const [v] = await q<{ id: string }>(`insert into ref_versi (label) values ($1) returning id`, [label]);
  await q(`insert into ref_harga_satuan (versi_id, kelas_bangunan, harga_per_m2) values ($1, 'Uji', 1000000)`, [v.id]);
  await q(`insert into ref_depresiasi (versi_id, umur_min, umur_max, faktor_bp) values ($1, 0, null, 10000)`, [v.id]);
  const bands: [string, number, number, number][] = [
    ["tidak_ada", 0, 0, 0], ["terdampak", 0, 500, 1000], ["ringan", 1000, 1750, 2500], ["berat", 2500, 3750, 5000], ["hancur", 5000, 7500, 10000],
  ];
  for (const [t, min, mid, max] of bands) {
    await q(`insert into ref_kategori_kerusakan (versi_id, tingkat, persen_min_bp, persen_tengah_bp, persen_max_bp) values ($1, $2, $3, $4, $5)`, [v.id, t, min, mid, max]);
  }
  for (const j of ["bangunan_perumahan","bangunan_industri","bangunan_umum_dagang","kendaraan_roda_kurang_4","kendaraan_roda_4","kendaraan_roda_lebih_4","non_bangunan_alang_alang","non_bangunan_sampah","non_bangunan_lain_lain"]) {
    await q(`insert into ref_aturan_taksiran (versi_id, jenis_objek, kewajiban) values ($1, $2, 'opsional')`, [v.id, j]);
  }
  return v.id;
}

async function newComponent(kejadianId: string, over: Record<string, unknown> = {}) {
  const [row] = await q<{ id: string }>(
    `insert into komponen_kerugian (kejadian_id, kategori, deskripsi, basis_penilaian, nilai_awal, nilai_min, nilai_max, penilai)
     values ($1, 'bangunan', 'Rumah tinggal (dummy)', $2, $3, 30000000, 70000000, $4) returning id`,
    [kejadianId, over.basis ?? "verifikasi_lapangan", over.awal ?? 50_000_000, U.petugas],
  );
  return row.id;
}

const draftPayload = (id: string, owner = U.petugas) => ({
  id, tanggal: "2026-11-03", jam: "10:15", lat: -7.25, lng: 112.75, alamat: "Alamat pemilik",
  kecamatan: "Gubeng", jenis_objek: "bangunan_perumahan", penyebab: "listrik", luas_terdampak_m2: 80,
  korban_luka: 0, korban_meninggal: 0, nilai_aset_diselamatkan: null, kolom_tidak_diisi: {},
  status: "draft", catatan_pengembalian: null, pendataan_berlanjut: false, tindak_lanjut_tanggal: null,
  is_dummy: false, dibuat_oleh: owner, catatan_kerugian_tidak_langsung: "Catatan pribadi", meta: { penilai: "Petugas" },
});

const draftComponent = (kejadianId: string, id = "00000000-0000-4000-8000-000000000101") => ({
  id, kejadian_id: kejadianId, kategori: "bangunan", deskripsi: "Bangunan pemilik", keputusan: "ditaksir",
  alasan_tidak_ditaksir: null, basis_penilaian: "verifikasi_lapangan", nilai_awal: 50000000,
  nilai_min: 40000000, nilai_max: 60000000, nilai_sebelum_kejadian: 100000000,
  nilai_sebelum_manual: false, penilai: U.petugas, sumber_pembanding: null, nilai_pembanding: null,
  status_verifikasi: "terverifikasi", taksir_cepat: false, rincian: { draft: { deskripsi: "Bangunan pemilik" } },
});

async function syncDraftAs(
  user: keyof typeof U,
  incident: ReturnType<typeof draftPayload>,
  components: ReturnType<typeof draftComponent>[],
  expectedRevision: number,
  requestId: string,
) {
  return as(user, () => q<{ sync_draft: string | number }>(
    `select sync_draft($1::jsonb, $2::jsonb, $3::bigint, $4::uuid) as sync_draft`,
    [JSON.stringify(incident), JSON.stringify(components), expectedRevision, requestId],
  ));
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB);
  await migrate(db);
  await db.exec(read("seed/baseline_statistik.sql"));
  for (const [name, id] of Object.entries(U)) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
      id,
      `${name}@test.local`,
      JSON.stringify({ nama: name }),
    ]);
    await db.query(`insert into profiles (id, nama, role) values ($1, $2, 'petugas')`, [id, name]);
  }
  await db.query(`update profiles set role = 'validator' where id = $1`, [U.validator]);
  await db.query(`update profiles set role = 'pimpinan' where id = $1`, [U.pimpinan]);
  await db.query(`update profiles set role = 'admin' where id = $1`, [U.admin]);
});

describe("migrations", () => {
  it("are idempotent (a second run changes nothing and does not fail)", async () => {
    const before = await q(`select count(*)::int as n from ref_harga_satuan`);
    await migrate(db);
    expect(await q(`select count(*)::int as n from ref_harga_satuan`)).toEqual(before);
  });

  it("does not auto-create a profile or assign any role when a user signs up in auth.users", async () => {
    const newId = "00000000-0000-0000-0000-000000000099";
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`,
      [newId, "baru@test.local", JSON.stringify({ nama: "Pengguna Baru", role: "admin" })],
    );
    const rows = await q<{ role: string }>(`select role from profiles where id = $1`, [newId]);
    expect(rows).toHaveLength(0);

    // Non-admin cannot register the user manually
    await expect(
      as("petugas", () => q(`select daftarkan_pengguna($1, 'petugas', $2)`, ["baru@test.local", "Pengguna Baru"])),
    ).rejects.toThrow(/peran_tidak_diizinkan/);

    // Pimpinan / System Admin can register the user manually
    await as("pimpinan", () => q(`select daftarkan_pengguna($1, 'petugas', $2)`, ["baru@test.local", "Pengguna Baru"]));
    const [registered] = await q<{ nama: string; role: string }>(`select nama, role from profiles where id = $1`, [newId]);
    expect(registered).toEqual({ nama: "Pengguna Baru", role: "petugas" });
  });

  it("ships reference data only as an active, flagged-for-validation placeholder", async () => {
    const [v] = await q<{ aktif: boolean; status: string; sumber: string }>(`select aktif, status, sumber from ref_versi where aktif`);
    expect(await q(`select 1 from ref_versi where status <> 'perlu_divalidasi'`)).toHaveLength(0);
    expect(v.aktif).toBe(true);
    expect(v.status).toBe("perlu_divalidasi");
    expect(v.sumber).toMatch(/bukan tarif\/standar resmi/);
    const unflagged = await q(`select 1 from ref_harga_satuan where status <> 'perlu_divalidasi'`);
    expect(unflagged).toHaveLength(0);
  });

  it("loads the baseline statistics from the generated seed", async () => {
    const [r] = await q<{ n: number; t: string }>(`select count(*)::int n, sum(taksiran_kerugian)::text t from statistik_bulanan`);
    expect(r.n).toBe(22);
    expect(r.t).toBe("38858000000");
  });
});

describe("row level security", () => {
  it("keeps drafts private and lets reviewers see submitted incidents", async () => {
    const id = await newIncident();
    expect(await as("petugas", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(1);
    expect(await as("petugas2", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(0);
    expect(await as("validator", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(0);
    expect(await as("pimpinan", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(0);
    expect(await as("admin", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(0);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    expect(await as("validator", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(1);
    expect(await as("pimpinan", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(1);
    expect(await as("admin", () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(1);
    expect(await as(null, () => q(`select count(*)::int from statistik_bulanan`))).toBeTruthy();
    await expect(as(null, () => q(`select id from kejadian`))).rejects.toThrow(/permission denied/);
  });

  it("does not let another account read, edit, or delete an owner's draft", async () => {
    const id = await newIncident();
    for (const user of ["petugas2", "validator", "pimpinan", "admin"] as const) {
      expect(await as(user, () => q(`select id from kejadian where id = $1`, [id]))).toHaveLength(0);
      expect(await as(user, () => q(`update kejadian set alamat = 'tidak boleh' where id = $1 returning id`, [id]))).toHaveLength(0);
      expect(await as(user, () => q(`delete from kejadian where id = $1 returning id`, [id]))).toHaveLength(0);
    }
  });

  it("only lets officers and admins create incidents, as themselves", async () => {
    const ins = (by: string) =>
      q(`insert into kejadian (tanggal, jenis_objek, dibuat_oleh) values ('2026-11-02','kendaraan_roda_4',$1)`, [by]);
    await expect(as("petugas", () => ins(U.petugas))).resolves.toBeDefined();
    await expect(as("petugas", () => ins(U.petugas2))).rejects.toThrow(/row-level security/);
    await expect(as("pimpinan", () => ins(U.pimpinan))).resolves.toBeDefined();
    await expect(as("validator", () => ins(U.validator))).rejects.toThrow(/row-level security/);
  });

  it("restricts reference data writes to admins (on an editable version)", async () => {
    const vid = await newDraftVersion("RLS uji");
    const upd = () => q(`update ref_harga_satuan set harga_per_m2 = harga_per_m2 + 1 where versi_id = $1 returning id`, [vid]);
    expect(await as("petugas", upd)).toHaveLength(0);
    expect(await as("validator", upd)).toHaveLength(0);
    expect((await as("admin", upd)).length).toBeGreaterThan(0);
    expect(await as("petugas", () => q(`select id from ref_harga_satuan`))).not.toHaveLength(0);
  });

  it("ships land prices as an inactive, flagged draft that only admins can change", async () => {
    const [v] = await q<{ id: string; aktif: boolean; terkunci: boolean }>(`select id, aktif, terkunci from ref_versi where label = 'Harga tanah NJOP 2024 (draf)'`);
    expect(v.aktif).toBe(false);
    expect(v.terkunci).toBe(false);
    const [n] = await q<{ n: number }>(`select count(*)::int n from ref_harga_tanah where versi_id = $1`, [v.id]);
    expect(n.n).toBe(153);
    expect(await q(`select 1 from ref_harga_tanah where status <> 'perlu_divalidasi' or sumber = ''`)).toHaveLength(0);
    // Everyone signed in can read; only an admin can write, and market prices must name their source.
    expect(await as("petugas", () => q(`select id from ref_harga_tanah limit 1`))).toHaveLength(1);
    const setPasar = (sumber: string) => () =>
      q(`update ref_harga_tanah set pasar_min = 6000000, pasar_max = 12000000, pasar_sumber = $2
         where versi_id = $1 and kelurahan = 'DUKUH KUPANG' returning id`, [v.id, sumber]);
    expect(await as("petugas", setPasar("Iklan, 14 Des 2026"))).toHaveLength(0);
    await expect(as("admin", setPasar(""))).rejects.toThrow();
    expect(await as("admin", setPasar("Iklan, 14 Des 2026"))).toHaveLength(1);
  });

  it("ships market land prices per kecamatan in the same draft version, matching the NJOP kecamatan", async () => {
    const [v] = await q<{ id: string }>(`select id from ref_versi where label = 'Harga tanah NJOP 2024 (draf)'`);
    const rows = await q<{ kecamatan: string; jumlah_sampel: number; pasar_p10: string; pasar_p90: string }>(
      `select kecamatan, jumlah_sampel, pasar_p10, pasar_p90 from ref_harga_tanah_pasar where versi_id = $1`, [v.id]);
    expect(rows).toHaveLength(31);
    expect(await q(`select 1 from ref_harga_tanah_pasar p where p.versi_id = $1 and not exists
      (select 1 from ref_harga_tanah t where t.versi_id = p.versi_id and t.kecamatan = p.kecamatan)`, [v.id])).toHaveLength(0);
    expect(await q(`select 1 from ref_harga_tanah_pasar where status <> 'perlu_divalidasi' or sumber = ''`)).toHaveLength(0);
    expect(rows.every((r) => Number(r.pasar_p10) <= Number(r.pasar_p90))).toBe(true);
    // Only an admin can change it, and the version stays editable until it is activated.
    const upd = () => q(`update ref_harga_tanah_pasar set jumlah_sampel = jumlah_sampel where versi_id = $1 returning id`, [v.id]);
    expect(await as("petugas", upd)).toHaveLength(0);
    expect((await as("admin", upd)).length).toBe(31);
  });

  it("does not let a user promote themselves", async () => {
    expect(await as("petugas", () => q(`update profiles set role = 'admin' where id = $1 returning id`, [U.petugas]))).toHaveLength(0);
    const [p] = await q<{ role: string }>(`select role from profiles where id = $1`, [U.petugas]);
    expect(p.role).toBe("petugas");
  });

  it("makes the audit trail read-only for everyone", async () => {
    await expect(as("admin", () => q(`delete from audit_log`))).rejects.toThrow(/permission denied/);
    await expect(as("petugas", () => q(`select * from audit_log`))).resolves.toHaveLength(0);
    expect((await as("validator", () => q(`select id from audit_log`))).length).toBeGreaterThan(0);
  });
});

describe("valuation rules", () => {
  it("requires basis, initial value and assessor for an assessed component", async () => {
    const id = await newIncident();
    await expect(
      q(`insert into komponen_kerugian (kejadian_id, kategori) values ($1, 'bangunan')`, [id]),
    ).rejects.toThrow(/komponen_ditaksir_lengkap/);
  });

  it("turns a blank valuation into a recorded decision", async () => {
    const id = await newIncident();
    await expect(
      q(`insert into komponen_kerugian (kejadian_id, kategori, keputusan) values ($1, 'lahan', 'tidak_ditaksir')`, [id]),
    ).rejects.toThrow(/komponen_tidak_ditaksir_alasan/);
    await expect(
      q(`insert into komponen_kerugian (kejadian_id, kategori, keputusan, alasan_tidak_ditaksir) values ($1,'lahan','tidak_ditaksir','Lahan terbuka, tidak ada nilai tercatat')`, [id]),
    ).resolves.toBeDefined();
  });

  it("stamps the officer as assessor and the active reference version", async () => {
    const id = await newIncident();
    const cid = await as("petugas", async () => {
      const [r] = await q<{ id: string }>(
        `insert into komponen_kerugian (kejadian_id, kategori, basis_penilaian, nilai_awal) values ($1,'bangunan','taksiran_cepat',1000) returning id`, [id]);
      return r.id;
    });
    const [c] = await q<{ penilai: string; ref_versi_id: string }>(`select penilai, ref_versi_id from komponen_kerugian where id = $1`, [cid]);
    expect(c.penilai).toBe(U.petugas);
    expect(c.ref_versi_id).not.toBeNull();
  });

  it("only lets validators set the final value, and records who and when", async () => {
    const id = await newIncident();
    const cid = await newComponent(id);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await expect(
      as("petugas", () => q(`update komponen_kerugian set nilai_final = 1 where id = $1`, [cid])),
    ).resolves.toHaveLength(0); // RLS: officer cannot touch a submitted record

    await expect(
      as("validator", () => q(`update komponen_kerugian set nilai_final = 45000000 where id = $1`, [cid])),
    ).rejects.toThrow(/komponen_revisi_beralasan/);

    await as("validator", () =>
      q(`update komponen_kerugian set nilai_final = 45000000, alasan_revisi = 'Hasil verifikasi lapangan' where id = $1`, [cid]));
    const [c] = await q<{ validator: string; tanggal_validasi: string | null }>(
      `select validator, tanggal_validasi from komponen_kerugian where id = $1`, [cid]);
    expect(c.validator).toBe(U.validator);
    expect(c.tanggal_validasi).not.toBeNull();
  });

  it("does not let a validator rewrite the officer's assessment", async () => {
    const id = await newIncident();
    const cid = await newComponent(id);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await expect(
      as("validator", () => q(`update komponen_kerugian set nilai_awal = 1 where id = $1`, [cid])),
    ).rejects.toThrow(/validator_hanya_boleh_menetapkan_nilai_final/);
  });

  it("voids a validation if the basis of the value changes afterwards", async () => {
    const id = await newIncident();
    const cid = await newComponent(id, { awal: 100 });
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await as("validator", () => q(`update komponen_kerugian set nilai_final = 100 where id = $1`, [cid]));
    await as("validator", () => q(`update kejadian set status = 'dikembalikan', catatan_pengembalian = 'Mohon cek luas' where id = $1`, [id]));
    await as("petugas", () => q(`update komponen_kerugian set nilai_awal = 120 where id = $1`, [cid]));
    const [c] = await q<{ nilai_final: string | null; validator: string | null }>(
      `select nilai_final, validator from komponen_kerugian where id = $1`, [cid]);
    expect(c.nilai_final).toBeNull();
    expect(c.validator).toBeNull();
  });
});

describe("status workflow and closing", () => {
  it("follows draft -> diajukan -> divalidasi -> ditutup and then becomes immutable", async () => {
    const id = await newIncident();
    const cid = await newComponent(id, { awal: 40_000_000 });
    const status = async () => (await q<{ status: string }>(`select status from kejadian where id = $1`, [id]))[0].status;

    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    expect(await status()).toBe("diajukan");

    // Not validated yet: refuse.
    await expect(as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [id])))
      .rejects.toThrow(/validasi_ditolak: nilai_final_belum_divalidasi:/);

    await as("validator", () => q(`update komponen_kerugian set nilai_final = 40000000 where id = $1`, [cid]));
    await as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [id]));
    await as("validator", () => q(`update kejadian set status = 'ditutup' where id = $1`, [id]));
    expect(await status()).toBe("ditutup");
    const [k] = await q<{ ditutup_pada: string | null }>(`select ditutup_pada from kejadian where id = $1`, [id]);
    expect(k.ditutup_pada).not.toBeNull();

    expect(await as("admin", () => q(`update kejadian set alamat = 'x' where id = $1 returning id`, [id]))).toHaveLength(0);
    await expect(q(`update komponen_kerugian set deskripsi = 'x' where id = $1`, [cid])).rejects.toThrow(/record_sudah_ditutup/);
    // Through RLS the same edit is simply not permitted (no rows are affected).
    expect(await as("admin", () => q(`update komponen_kerugian set deskripsi = 'x' where id = $1 returning id`, [cid]))).toHaveLength(0);
  });

  it("refuses to close while required fields are blank, unless a reason is recorded", async () => {
    const id = await newIncident({ jam: null, lat: null, lng: null });
    const cid = await newComponent(id);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await as("validator", () => q(`update komponen_kerugian set nilai_final = 50000000 where id = $1`, [cid]));
    await expect(as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [id])))
      .rejects.toThrow(/validasi_ditolak: .*kolom_wajib:jam/);

    // Recording the decision (not inventing data) makes the record eligible.
    await as("admin", () =>
      q(`update kejadian set kolom_tidak_diisi = $2 where id = $1`, [id, JSON.stringify({
        jam: "Saksi tidak dapat memastikan", lat: "Tidak ada sinyal GPS", lng: "Tidak ada sinyal GPS" })]));
    await as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [id]));
  });

  it("keeps a record in data collection until it is marked complete", async () => {
    const id = await newIncident();
    const cid = await newComponent(id);
    await as("petugas", () => q(`update kejadian set pendataan_berlanjut = true, tindak_lanjut_tanggal = '2026-12-01' where id = $1`, [id]));
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await as("validator", () => q(`update komponen_kerugian set nilai_final = 50000000 where id = $1`, [cid]));
    await as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [id]));
    await expect(as("validator", () => q(`update kejadian set status = 'ditutup' where id = $1`, [id])))
      .rejects.toThrow(/tutup_ditolak: masih_dalam_pendataan/);
    await as("validator", () => q(`update kejadian set pendataan_berlanjut = false where id = $1`, [id]));
    await as("validator", () => q(`update kejadian set status = 'ditutup' where id = $1`, [id]));
  });

  it("requires a comment to return a record and blocks invalid transitions", async () => {
    const id = await newIncident();
    await newComponent(id);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await expect(as("validator", () => q(`update kejadian set status = 'dikembalikan' where id = $1`, [id])))
      .rejects.toThrow(/komentar_pengembalian_wajib/);
    await as("validator", () => q(`update kejadian set status = 'dikembalikan', catatan_pengembalian = 'Lengkapi foto' where id = $1`, [id]));
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));

    const draft = await newIncident();
    expect(await as("admin", () => q(`update kejadian set status = 'ditutup' where id = $1 returning id`, [draft]))).toHaveLength(0);
    await expect(as("petugas", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [draft])))
      .rejects.toThrow(/transisi_status_tidak_valid|peran_tidak_diizinkan/);
  });

  it("rejects transitions from submitted or returned back to draft", async () => {
    const submitted = await newIncident();
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [submitted]));
    await expect(as("validator", () => q(`update kejadian set status = 'draft' where id = $1`, [submitted])))
      .rejects.toThrow(/transisi_ke_draft_tidak_valid/);

    const returned = await newIncident();
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [returned]));
    await as("validator", () => q(`update kejadian set status = 'dikembalikan', catatan_pengembalian = 'Perlu dilengkapi' where id = $1`, [returned]));
    await expect(as("petugas", () => q(`update kejadian set status = 'draft' where id = $1`, [returned])))
      .rejects.toThrow(/transisi_ke_draft_tidak_valid/);
  });

  it("does not let a validator edit field data", async () => {
    const id = await newIncident();
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await expect(as("validator", () => q(`update kejadian set alamat = 'diubah' where id = $1`, [id])))
      .rejects.toThrow(/validator_tidak_boleh_mengubah_data_lapangan/);
  });

  it("enforces that a mandatory valuation exists before validation", async () => {
    const id = await newIncident();
    await q(
      `insert into komponen_kerugian (kejadian_id, kategori, keputusan, alasan_tidak_ditaksir) values ($1,'bangunan','tidak_ditaksir','Belum ada akses lokasi')`,
      [id]);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await expect(as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [id])))
      .rejects.toThrow(/validasi_ditolak: taksiran_wajib/);
  });
});

describe("sync support", () => {
  it("stores client-only incident data in meta", async () => {
    const id = await newIncident();
    await as("petugas", () => q(`update kejadian set meta = $2 where id = $1`, [id, JSON.stringify({ taksirCepat: true })]));
    const [k] = await q<{ meta: { taksirCepat: boolean } }>(`select meta from kejadian where id = $1`, [id]);
    expect(k.meta.taksirCepat).toBe(true);
  });

  it("records the validator's readable name when a final value is set", async () => {
    const id = await newIncident();
    const cid = await newComponent(id);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await as("validator", () => q(`update komponen_kerugian set nilai_final = 50000000 where id = $1`, [cid]));
    const [c] = await q<{ validator_nama: string }>(`select validator_nama from komponen_kerugian where id = $1`, [cid]);
    expect(c.validator_nama).toBe("validator");
  });
});

describe("audit trail", () => {
  it("does not create field audit rows for draft edits", async () => {
    const id = await newIncident();
    await as("petugas", () => q(`update kejadian set alamat = 'Alamat baru (dummy)' where id = $1`, [id]));
    const rows = await q<{
      user_id: string; aksi: string; nilai_lama: Record<string, unknown>; nilai_baru: Record<string, unknown>;
      ref_versi_id: string | null; waktu: string;
    }>(`select * from audit_log where record_id = $1`, [id]);
    expect(rows).toHaveLength(0);
  });

  it("creates one complete, redacted server snapshot when a draft is submitted", async () => {
    const id = await newIncident();
    const componentId = await newComponent(id);
    await as("petugas", () => q(
      `update kejadian set catatan_kerugian_tidak_langsung = 'Catatan pribadi' where id = $1`, [id]));
    await as("petugas", () => q(
      `insert into foto_bukti (id, kejadian_id, storage_path, keterangan, diunggah_oleh)
       values ($1, $2, $3, $4, $5)`,
      ["00000000-0000-4000-8000-000000000202", id, `${id}/foto.jpg`, "Nama korban", U.petugas],
    ));
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));

    const rows = await q<{
      aksi: string;
      nilai_baru: {
        kejadian: Record<string, unknown>;
        komponen: Record<string, unknown>[];
        foto_bukti: Record<string, unknown>[];
      };
      user_id: string;
    }>(
      `select aksi, nilai_baru, user_id from audit_log where record_id = $1`, [id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].aksi).toBe("SUBMIT_SNAPSHOT");
    expect(rows[0].user_id).toBe(U.petugas);
    expect(rows[0].nilai_baru.kejadian).toMatchObject({
      id, status: "diajukan", alamat: "[disamarkan]", lat: "[disamarkan]", lng: "[disamarkan]",
      catatan_kerugian_tidak_langsung: "[disamarkan]",
    });
    expect(rows[0].nilai_baru.komponen).toHaveLength(1);
    expect(rows[0].nilai_baru.komponen[0]).toMatchObject({ id: componentId, nilai_awal: 50000000, deskripsi: "[disamarkan]" });
    expect(rows[0].nilai_baru.foto_bukti).toHaveLength(1);
    expect(rows[0].nilai_baru.foto_bukti[0]).toMatchObject({ storage_path: `${id}/foto.jpg`, keterangan: "[disamarkan]" });

    await as("admin", () => q(
      `update kejadian set alamat = 'Alamat baru', kecamatan = 'Wonokromo' where id = $1`, [id]));
    const later = await q<{ aksi: string; nilai_lama: Record<string, unknown>; nilai_baru: Record<string, unknown> }>(
      `select aksi, nilai_lama, nilai_baru from audit_log where record_id = $1 and aksi = 'UPDATE'`, [id]);
    expect(later).toHaveLength(1);
    expect(later[0].nilai_lama).toMatchObject({ alamat: "[disamarkan]" });
    expect(later[0].nilai_baru).toMatchObject({ alamat: "[disamarkan]", kecamatan: "Wonokromo" });
    expect(await q(`select id from audit_log where record_id = $1`, [id])).toHaveLength(2);
  });

  it("sanitizes existing audit payloads when the migration is rerun", async () => {
    const id = "00000000-0000-4000-8000-000000000303";
    await q(
      `insert into audit_log (tabel, record_id, aksi, nilai_lama, nilai_baru)
       values ('kejadian', $1, 'UPDATE', $2::jsonb, $3::jsonb)`,
      [id, JSON.stringify({ alamat: "alamat lama", lat: -7.2, catatanTidakLangsung: "catatan lama" }), JSON.stringify({ lng: 112.7, meta: { catatan_pengembalian: "komentar lama" } })],
    );
    await db.exec(read("migrations/20261208000100_draft_sync.sql"));
    const [row] = await q<{ nilai_lama: Record<string, unknown>; nilai_baru: Record<string, unknown> }>(
      `select nilai_lama, nilai_baru from audit_log where record_id = $1`, [id]);
    expect(row.nilai_lama).toEqual({ alamat: "[disamarkan]", lat: "[disamarkan]", catatanTidakLangsung: "[disamarkan]" });
    expect(row.nilai_baru).toEqual({ lng: "[disamarkan]", meta: { catatan_pengembalian: "[disamarkan]" } });
  });

  it("syncs drafts atomically, idempotently, and only for their owner at the expected revision", async () => {
    const id = "00000000-0000-4000-8000-000000000404";
    const requestId = "00000000-0000-4000-8000-000000000405";
    const incident = draftPayload(id);
    const components = [draftComponent(id)];

    const first = await syncDraftAs("petugas", incident, components, 0, requestId);
    const revision = Number(first[0].sync_draft);
    expect(revision).toBeGreaterThan(0);
    const retry = await syncDraftAs("petugas", incident, components, 0, requestId);
    expect(Number(retry[0].sync_draft)).toBe(revision);
    expect(await q(`select id from kejadian where id = $1`, [id])).toHaveLength(1);
    expect(await q(`select id from komponen_kerugian where kejadian_id = $1`, [id])).toHaveLength(1);
    expect(await q(`select id from audit_log where record_id = $1`, [id])).toHaveLength(0);

    await expect(syncDraftAs("petugas2", incident, components, revision, "00000000-0000-4000-8000-000000000406"))
      .rejects.toThrow(/draft_sync_owner_or_status_invalid|row-level security/);
    await expect(syncDraftAs("petugas", incident, components, 0, "00000000-0000-4000-8000-000000000407"))
      .rejects.toThrow(/draft_revision_conflict/);

    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    expect((await q<{ status: string }>(`select status from kejadian where id = $1`, [id]))[0].status).toBe("diajukan");
    const submittedRevision = Number((await q<{ sync_revision: string }>(`select sync_revision from kejadian where id = $1`, [id]))[0].sync_revision);
    await expect(syncDraftAs("petugas", incident, components, submittedRevision, "00000000-0000-4000-8000-000000000408"))
      .rejects.toThrow(/draft_sync_not_draft/);
  });

  it("does not retain a draft DELETE audit payload", async () => {
    const id = await newIncident();
    await as("petugas", () => q(`delete from kejadian where id = $1`, [id]));
    expect(await q(`select id from audit_log where record_id = $1`, [id])).toHaveLength(0);
  });

  it("logs reference-data edits and skips no-op updates", async () => {
    const vid = await newDraftVersion("Audit uji");
    const [h] = await q<{ id: string }>(`select id from ref_harga_satuan where versi_id = $1 limit 1`, [vid]);
    const before = (await q(`select 1 from audit_log where record_id = $1`, [h.id])).length;
    await as("admin", () => q(`update ref_harga_satuan set harga_per_m2 = harga_per_m2 where id = $1`, [h.id]));
    expect((await q(`select 1 from audit_log where record_id = $1`, [h.id])).length).toBe(before);
    await as("admin", () => q(`update ref_harga_satuan set harga_per_m2 = 123456 where id = $1`, [h.id]));
    const [log] = await q<{ nilai_lama: Record<string, unknown>; nilai_baru: Record<string, unknown>; user_id: string; ref_versi_id: string }>(
      `select nilai_lama, nilai_baru, user_id, ref_versi_id from audit_log where record_id = $1 order by id desc limit 1`, [h.id]);
    expect(log.nilai_baru).toEqual({ harga_per_m2: 123456 });
    expect(log.user_id).toBe(U.admin);
    expect(log.ref_versi_id).toBe(vid);
  });
});

describe("reference versioning", () => {
  it("locks the seeded active version against edits and deletion", async () => {
    const [v] = await q<{ id: string; terkunci: boolean }>(`select id, terkunci from ref_versi where aktif`);
    expect(v.terkunci).toBe(true);
    await expect(q(`update ref_harga_satuan set harga_per_m2 = 1 where versi_id = $1`, [v.id])).rejects.toThrow(/versi_terkunci/);
    await expect(q(`delete from ref_aturan_taksiran where versi_id = $1`, [v.id])).rejects.toThrow(/versi_terkunci/);
    await expect(q(`update ref_versi set label = 'x' where id = $1`, [v.id])).rejects.toThrow(/versi_terkunci/);
    await expect(q(`delete from ref_versi where id = $1`, [v.id])).rejects.toThrow(/versi_terkunci/);
  });

  it("only lets admins activate a complete version, and locks it", async () => {
    const vid = await newDraftVersion("Aktivasi uji");
    await expect(as("validator", () => q(`select aktifkan_versi($1)`, [vid]))).rejects.toThrow(/peran_tidak_diizinkan|permission denied/);
    await as("admin", () => q(`select aktifkan_versi($1)`, [vid]));
    const rows = await q<{ id: string; aktif: boolean; terkunci: boolean }>(`select id, aktif, terkunci from ref_versi where aktif`);
    expect(rows).toEqual([{ id: vid, aktif: true, terkunci: true }]);
    await expect(q(`update ref_harga_satuan set harga_per_m2 = 5 where versi_id = $1`, [vid])).rejects.toThrow(/versi_terkunci/);
    // new records pick up the newly active version; older ones keep theirs
    const id = await newIncident();
    const [k] = await q<{ ref_versi_id: string }>(`select ref_versi_id from kejadian where id = $1`, [id]);
    expect(k.ref_versi_id).toBe(vid);
  });

  it("refuses to activate an incomplete version", async () => {
    const [v] = await q<{ id: string }>(`insert into ref_versi (label) values ('Kosong') returning id`);
    await expect(as("admin", () => q(`select aktifkan_versi($1)`, [v.id]))).rejects.toThrow(/versi_tidak_lengkap: harga_satuan_kosong, depresiasi_kosong, pita_kerusakan_tidak_lengkap, aturan_taksiran_tidak_lengkap/);
  });
});
