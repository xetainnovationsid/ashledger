/**
 * Damage bands, value before the incident, and indirect-loss note (migrations 20261126…).
 * Runs every migration in PGlite with a stub of Supabase's auth schema.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const files = readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();

const U = {
  petugas: "00000000-0000-0000-0000-0000000000a1",
  validator: "00000000-0000-0000-0000-0000000000a2",
  admin: "00000000-0000-0000-0000-0000000000a3",
};

const STUB = `
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
`;

let db: PGlite;
const migrate = async () => { for (const f of files) await db.exec(readFileSync(path.join(root, "migrations", f), "utf8")); };
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

async function as<T>(user: keyof typeof U, fn: () => Promise<T>): Promise<T> {
  await db.exec("set role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U[user]]);
  try { return await fn(); } finally {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

async function newIncident(): Promise<string> {
  const [r] = await q<{ id: string }>(
    `insert into kejadian (tanggal, jam, lat, lng, jenis_objek, penyebab, luas_terdampak_m2, dibuat_oleh, is_dummy)
     values ('2026-11-01', '19:30', -7.25, 112.75, 'bangunan_perumahan', 'listrik', 80, $1, true) returning id`, [U.petugas]);
  return r.id;
}
async function newComponent(kejadianId: string): Promise<string> {
  const [r] = await q<{ id: string }>(
    `insert into komponen_kerugian (kejadian_id, kategori, basis_penilaian, nilai_awal, nilai_min, nilai_max, penilai)
     values ($1, 'bangunan', 'verifikasi_lapangan', 50000000, 30000000, 70000000, $2) returning id`, [kejadianId, U.petugas]);
  return r.id;
}

const bands = (versi: string) =>
  q<{ tingkat: string; persen_min_bp: number; persen_tengah_bp: number; persen_max_bp: number; status: string }>(
    `select tingkat, persen_min_bp, persen_tengah_bp, persen_max_bp, status from ref_kategori_kerusakan
      where versi_id = $1 order by persen_min_bp, persen_max_bp`, [versi]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB);
  await migrate();
  for (const [name, id] of Object.entries(U)) {
    await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, $2)`, [id, JSON.stringify({ nama: name })]);
  }
  await db.query(`update profiles set role = 'validator' where id = $1`, [U.validator]);
  await db.query(`update profiles set role = 'admin' where id = $1`, [U.admin]);
});

describe("damage bands", () => {
  it("adds the new levels to the enum and keeps the legacy ones", async () => {
    const rows = await q<{ v: string }>(`select unnest(enum_range(null::tingkat_kerusakan))::text as v`);
    expect(rows.map((r) => r.v)).toEqual(expect.arrayContaining(["tidak_ada", "terdampak", "ringan", "berat", "hancur", "sedang", "hangus_total"]));
  });

  it("activates a new, flagged reference version with the five bands and leaves the old one locked", async () => {
    const versions = await q<{ id: string; label: string; aktif: boolean; terkunci: boolean; status: string }>(
      `select id, label, aktif, terkunci, status from ref_versi`);
    const active = versions.filter((v) => v.aktif);
    expect(active).toHaveLength(1);
    expect(active[0]).toMatchObject({ label: "Draf pita kerusakan (placeholder)", terkunci: true, status: "perlu_divalidasi" });
    const old = versions.find((v) => v.label === "Draf awal (placeholder)")!;
    expect(old).toMatchObject({ aktif: false, terkunci: true });

    const nowBands = await bands(active[0].id);
    expect(nowBands.map((b) => [b.tingkat, b.persen_min_bp, b.persen_tengah_bp, b.persen_max_bp])).toEqual([
      ["tidak_ada", 0, 0, 0], ["terdampak", 0, 500, 1000], ["ringan", 1000, 1750, 2500], ["berat", 2500, 3750, 5000], ["hancur", 5000, 7500, 10000],
    ]);
    expect(nowBands.every((b) => b.status === "perlu_divalidasi")).toBe(true);
    expect((await bands(old.id)).map((b) => b.tingkat).sort()).toEqual(["berat", "hangus_total", "ringan", "sedang"]);

    const count = async (t: string, v: string) => (await q<{ n: number }>(`select count(*)::int n from ${t} where versi_id = $1`, [v]))[0].n;
    for (const t of ["ref_harga_satuan", "ref_depresiasi", "ref_aturan_taksiran"]) {
      expect(await count(t, active[0].id)).toBeGreaterThan(0);
      expect(await count(t, active[0].id)).toBe(await count(t, old.id));
    }
  });

  it("new incidents pick up the new active version", async () => {
    const id = await newIncident();
    const [k] = await q<{ label: string }>(`select v.label from kejadian k join ref_versi v on v.id = k.ref_versi_id where k.id = $1`, [id]);
    expect(k.label).toBe("Draf pita kerusakan (placeholder)");
  });

  it("is idempotent: running everything again adds no version", async () => {
    const n = async () => (await q<{ n: number }>(`select count(*)::int n from ref_versi`))[0].n;
    const before = await n();
    await migrate();
    expect(await n()).toBe(before);
  });

  it("refuses to activate a version that still has only the old four levels", async () => {
    const [v] = await q<{ id: string }>(`insert into ref_versi (label) values ('Pita lama') returning id`);
    await q(`insert into ref_harga_satuan (versi_id, kelas_bangunan, harga_per_m2) values ($1, 'Uji', 1)`, [v.id]);
    await q(`insert into ref_depresiasi (versi_id, umur_min, umur_max, faktor_bp) values ($1, 0, null, 10000)`, [v.id]);
    for (const t of ["ringan", "sedang", "berat", "hangus_total"]) {
      await q(`insert into ref_kategori_kerusakan (versi_id, tingkat, persen_min_bp, persen_tengah_bp, persen_max_bp) values ($1, $2, 0, 5000, 10000)`, [v.id, t]);
    }
    for (const j of ["bangunan_perumahan", "bangunan_industri", "bangunan_umum_dagang", "kendaraan_roda_kurang_4", "kendaraan_roda_4", "kendaraan_roda_lebih_4", "non_bangunan_alang_alang", "non_bangunan_sampah", "non_bangunan_lain_lain"]) {
      await q(`insert into ref_aturan_taksiran (versi_id, jenis_objek, kewajiban) values ($1, $2, 'opsional')`, [v.id, j]);
    }
    await expect(as("admin", () => q(`select aktifkan_versi($1)`, [v.id]))).rejects.toThrow(/versi_tidak_lengkap: pita_kerusakan_tidak_lengkap/);
  });
});

describe("value before the incident", () => {
  it("is stored per component and may not be negative", async () => {
    const cid = await newComponent(await newIncident());
    await q(`update komponen_kerugian set nilai_sebelum_kejadian = 90000000, nilai_sebelum_manual = true where id = $1`, [cid]);
    const [c] = await q<{ nilai_sebelum_kejadian: string; nilai_sebelum_manual: boolean }>(
      `select nilai_sebelum_kejadian::text, nilai_sebelum_manual from komponen_kerugian where id = $1`, [cid]);
    expect(c).toEqual({ nilai_sebelum_kejadian: "90000000", nilai_sebelum_manual: true });
    await expect(q(`update komponen_kerugian set nilai_sebelum_kejadian = -1 where id = $1`, [cid])).rejects.toThrow(/komponen_nilai_sebelum_tidak_negatif/);
  });

  it("is set by the officer; a validator cannot change it", async () => {
    const id = await newIncident();
    const cid = await newComponent(id);
    await as("petugas", () => q(`update komponen_kerugian set nilai_sebelum_kejadian = 70000000 where id = $1`, [cid]));
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [id]));
    await expect(as("validator", () => q(`update komponen_kerugian set nilai_sebelum_kejadian = 1 where id = $1`, [cid])))
      .rejects.toThrow(/validator_hanya_boleh_menetapkan_nilai_final/);
  });

  it("changes to it are recorded in the audit trail", async () => {
    const id = await newIncident();
    const cid = await newComponent(id);
    await as("petugas", () => q(`update komponen_kerugian set nilai_sebelum_kejadian = 55000000, nilai_sebelum_manual = true where id = $1`, [cid]));
    const [log] = await q<{ nilai_baru: Record<string, unknown>; user_id: string }>(
      `select nilai_baru, user_id from audit_log where record_id = $1 and aksi = 'UPDATE' order by id desc limit 1`, [cid]);
    expect(log.user_id).toBe(U.petugas);
    expect(log.nilai_baru).toMatchObject({ nilai_sebelum_kejadian: 55000000, nilai_sebelum_manual: true });
  });
});

describe("indirect losses", () => {
  it("are kept as a note only: default empty, stored as text, no value column involved", async () => {
    const id = await newIncident();
    expect((await q<{ c: string }>(`select catatan_kerugian_tidak_langsung c from kejadian where id = $1`, [id]))[0].c).toBe("");
    await as("petugas", () => q(`update kejadian set catatan_kerugian_tidak_langsung = 'Usaha berhenti beroperasi dua minggu' where id = $1`, [id]));
    expect((await q<{ c: string }>(`select catatan_kerugian_tidak_langsung c from kejadian where id = $1`, [id]))[0].c).toMatch(/Usaha berhenti/);
    const cols = await q<{ column_name: string }>(
      `select column_name from information_schema.columns where table_name = 'kejadian' and column_name like '%tidak_langsung%'`);
    expect(cols.map((c) => c.column_name)).toEqual(["catatan_kerugian_tidak_langsung"]);
  });
});
