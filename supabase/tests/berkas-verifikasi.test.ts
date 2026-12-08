/**
 * Tests for berkas_verifikasi (published verified documents)
 * - RLS: anon cannot SELECT, only Validator/Admin can publish
 * - Public RPC: verifikasi_berkas() returns only whitelisted columns
 * - Hash integrity: computed hash matches stored hash when data unchanged
 * - Auto-cancellation: trigger cancels berkas when kejadian leaves divalidasi/ditutup
 * - Uniqueness: max one active berkas per kejadian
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
  validator: "00000000-0000-0000-0000-000000000003",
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

async function newIncident(over: Record<string, unknown> = {}) {
  const [row] = await q<{ id: string }>(
    `insert into kejadian (tanggal, jam, lat, lng, alamat, kecamatan, jenis_objek, penyebab, luas_terdampak_m2, dibuat_oleh, is_dummy)
     values ('2026-11-01', $1, $2, $3, 'Jl. Contoh', 'Contoh', 'bangunan_perumahan', $4, 80, $5, true) returning id`,
    [over["jam"] ?? "19:30", over["lat"] ?? -7.25, over["lng"] ?? 112.75, over["penyebab"] ?? "listrik", U.petugas],
  );
  return row.id;
}

/** Use existing active version from migrations, or create one if needed */
async function getActiveVersion(): Promise<string> {
  const [existing] = await q<{ id: string }>(`select id from ref_versi where aktif = true limit 1`);
  if (existing) return existing.id;

  // No active version, create one (happens if migrations haven't run full setup)
  const [v] = await q<{ id: string }>(`insert into ref_versi (label) values ('Fallback v1') returning id`);
  return v.id;
}

/** Create incident with one component, validate it */
async function validateIncident(kejadian_id: string, validator_id: string = U.validator) {
  // Add component
  await as("petugas", async () => {
    await q(`insert into komponen_kerugian (kejadian_id, kategori, keputusan, basis_penilaian, nilai_awal, penilai)
             values ($1, 'bangunan', 'ditaksir', 'verifikasi_lapangan', 100000000, $2)`, [kejadian_id, U.petugas]);
  });

  // Submit
  await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [kejadian_id]));

  // Validator: set nilai_final
  const [komponen] = await q<{ id: string }>(`select id from komponen_kerugian where kejadian_id = $1`, [kejadian_id]);
  await as("validator", () =>
    q(`update komponen_kerugian set nilai_final = 100000000 where id = $1`, [komponen.id]),
  );

  // Validate kejadian
  await as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [kejadian_id]));
}

describe("berkas_verifikasi (published verified documents)", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    await migrate(db);

    // Create test users in auth.users (trigger will auto-create profiles)
    for (const [name, id] of Object.entries(U)) {
      await q(`insert into auth.users (id, email) values ($1, $2)`, [id, `${name}@test.local`]);
    }

    // Set roles and names for test users (profiles auto-created with default role='petugas')
    for (const [name, id] of Object.entries(U)) {
      const role = name === "petugas" ? "petugas" : name;
      await q(`update profiles set nama = $1, role = $2 where id = $3`, [name, role, id]);
    }
  });

  it("1. anonymous cannot SELECT berkas_verifikasi (RLS blocked)", async () => {
    // Create a minimal berkas first
    const kejadian_id = await newIncident();
    await getActiveVersion();
    await validateIncident(kejadian_id);

    // Publish berkas
    const [bv] = await as("validator", () =>
      q<{ id: string }>(`select id from (select * from terbitkan_berkas($1)) t(id, nomor_berkas, token, status, diterbitkan_pada)`, [kejadian_id]),
    );

    // Anonymous try to SELECT: should get 0 rows (RLS denies)
    const rows = await as(null, () => q(`select id from berkas_verifikasi`));
    expect(rows).toHaveLength(0);
  });

  it("2. verifikasi_berkas returns only whitelisted columns (no alamat, lat, lng)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    // Publish berkas
    const [bv] = await as("validator", () =>
      q<{ token: string }>(`select token from (select * from terbitkan_berkas($1)) t(id, nomor_berkas, token, status, diterbitkan_pada)`, [kejadian_id]),
    );

    // Public verify: should work and return only whitelisted fields
    const result = await as(null, () =>
      q<{
        nomor_berkas: string;
        status: string;
        diterbitkan_pada: string;
        tanggal_validasi: string;
        peran_validator: string;
        hash_cocok: boolean;
        alamat?: string;
        lat?: number;
        lng?: number;
      }>(`select * from verifikasi_berkas($1)`, [bv.token]),
    );

    expect(result).toHaveLength(1);
    const row = result[0];
    expect(row.nomor_berkas).toMatch(/^DPKP-AL-\d{4}-\d{4}$/);
    expect(row.status).toBe("aktif");
    expect(row.peran_validator).toBe("Validator DPKP");
    expect(row.hash_cocok).toBe(true);
    // No sensitive fields
    expect(row.alamat).toBeUndefined();
    expect(row.lat).toBeUndefined();
    expect(row.lng).toBeUndefined();
  });

  it("3. without victim approval, loss values not shown (tampilkan_nilai = false)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    // Publish WITHOUT persetujuan_korban_pada set
    const [bv] = await as("validator", () =>
      q<{ token: string }>(`select token from (select * from terbitkan_berkas($1)) t(id, nomor_berkas, token, status, diterbitkan_pada)`, [kejadian_id]),
    );

    // Verify: nilai fields should be NULL
    const result = await as(null, () =>
      q<{ total_nilai_min: number; total_nilai_tengah: number; total_nilai_max: number }>(
        `select total_nilai_min, total_nilai_tengah, total_nilai_max from verifikasi_berkas($1)`,
        [bv.token],
      ),
    );

    expect(result[0].total_nilai_min).toBeNull();
    expect(result[0].total_nilai_tengah).toBeNull();
    expect(result[0].total_nilai_max).toBeNull();
  });

  it("4. with victim approval, loss values ARE shown", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    // Set persetujuan_korban_pada (use admin to bypass validator restrictions)
    await as("admin", () => q(`update kejadian set persetujuan_korban_pada = now() where id = $1`, [kejadian_id]));

    // Publish AFTER approval set
    const [bv] = await as("validator", () =>
      q<{ token: string }>(`select token from (select * from terbitkan_berkas($1)) t(id, nomor_berkas, token, status, diterbitkan_pada)`, [kejadian_id]),
    );

    // Verify: nilai fields should be populated
    const result = await as(null, () =>
      q<{ total_nilai_min: number; total_nilai_tengah: number; total_nilai_max: number }>(
        `select total_nilai_min, total_nilai_tengah, total_nilai_max from verifikasi_berkas($1)`,
        [bv.token],
      ),
    );

    expect(result[0].total_nilai_min).toBe(100000000);
    expect(result[0].total_nilai_tengah).toBe(100000000);
    expect(result[0].total_nilai_max).toBe(100000000);
  });

  it("5. hash_cocok becomes false if loss values change after publication", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    // Publish berkas
    const [bv] = await as("validator", () =>
      q<{ token: string }>(`select token from (select * from terbitkan_berkas($1)) t(id, nomor_berkas, token, status, diterbitkan_pada)`, [kejadian_id]),
    );

    // Verify: hash should match initially
    let result = await as(null, () => q<{ hash_cocok: boolean }>(`select hash_cocok from verifikasi_berkas($1)`, [bv.token]));
    expect(result[0].hash_cocok).toBe(true);

    // Change nilai_final
    const [komponen] = await q<{ id: string }>(`select id from komponen_kerugian where kejadian_id = $1`, [kejadian_id]);
    await as("validator", () => q(`update komponen_kerugian set nilai_final = 200000000 where id = $1`, [komponen.id]));

    // Verify again: hash_cocok should now be false
    result = await as(null, () => q<{ hash_cocok: boolean }>(`select hash_cocok from verifikasi_berkas($1)`, [bv.token]));
    expect(result[0].hash_cocok).toBe(false);
  });

  it("6. record returned cancels active berkas automatically (trigger)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    // Publish berkas
    const [bv] = await as("validator", () =>
      q<{ id: string }>(`select id from (select * from terbitkan_berkas($1)) t(id, nomor_berkas, token, status, diterbitkan_pada)`, [kejadian_id]),
    );

    // Verify: status is aktif
    let status = await as("validator", () => q<{ status: string }>(`select status from berkas_verifikasi where id = $1`, [bv.id]));
    expect(status[0].status).toBe("aktif");

    // Return kejadian
    await as("validator", () =>
      q(`update kejadian set status = 'dikembalikan', catatan_pengembalian = 'Test' where id = $1`, [kejadian_id]),
    );

    // Verify: berkas should now be dibatalkan
    status = await as("validator", () => q<{ status: string; alasan_batal: string }>(`select status, alasan_batal from berkas_verifikasi where id = $1`, [bv.id]));
    expect(status[0].status).toBe("dibatalkan");
    expect(status[0].alasan_batal).toBe("Record dikembalikan");
  });

  it("7. only Validator/Admin can publish (petugas cannot)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    // Petugas try to publish: should fail
    const result = await as("petugas", async () => {
      try {
        await q(`select * from terbitkan_berkas($1)`, [kejadian_id]);
        return { success: true };
      } catch (err: unknown) {
        return { success: false, error: (err as Error).message };
      }
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("peran_tidak_diizinkan");
  });

  it("8. max one active berkas per kejadian (unique index enforced)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    // Publish first berkas
    await as("validator", () => q(`select * from terbitkan_berkas($1)`, [kejadian_id]));

    // Try to publish again from different validator: should return existing one
    const result = await as("validator", async () => {
      const [bv1] = await q<{ nomor_berkas: string }>(
        `select nomor_berkas from (select * from terbitkan_berkas($1)) t(id, nomor_berkas, token, status, diterbitkan_pada)`,
        [kejadian_id],
      );
      return bv1.nomor_berkas;
    });

    // Verify there's exactly 1 active berkas
    const count = await as("validator", () =>
      q<{ cnt: number }>(`select count(*) as cnt from berkas_verifikasi where kejadian_id = $1 and status = 'aktif'`, [kejadian_id]),
    );
    expect(count[0].cnt).toBe(1);
  });
});
