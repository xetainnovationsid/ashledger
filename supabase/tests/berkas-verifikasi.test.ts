/**
 * Tests for berkas_verifikasi (published verified documents)
 * - Access: anon cannot touch the table; petugas sees nothing; validator can read but never write directly
 * - Public RPC: verifikasi_berkas() returns only whitelisted columns; unknown token -> 'tidak_ditemukan'
 * - Hash integrity: hash_cocok turns false when covered data changes
 * - Consent: loss totals are shown only while the victim's consent is on file (live), the berkas is
 *   active and the hash matches
 * - Auto-cancellation: trigger cancels berkas when kejadian leaves divalidasi/ditutup
 * - Uniqueness: max one active berkas per kejadian
 * - Secrecy: the public token never appears in audit_log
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

// Fixture range for the single assessed component. Distinct values so a swapped min/final/max is caught.
// Max is high enough to keep later revisions (nilai_final = 200_000_000) inside the range.
const NILAI_MIN = 50_000_000;
const NILAI_FINAL = 100_000_000;
const NILAI_MAX = 250_000_000;

type VerifyRow = {
  nomor_berkas: string | null;
  status: string;
  diterbitkan_pada: string | null;
  tanggal_validasi: string | null;
  peran_validator: string | null;
  hash_cocok: boolean | null;
  total_nilai_min: number | null;
  total_nilai_final: number | null;
  total_nilai_max: number | null;
};
type Issued = { id: string; nomor_berkas: string; token: string; status: string; diterbitkan_pada: string };

let db: PGlite;

async function migrate(target: PGlite) {
  for (const f of migrationFiles) await target.exec(read(`migrations/${f}`));
}

/** Run a callback as an app user, or as anon when user is null. Always restores the owner role. */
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

/** Runs fn and returns the error message, or null when it did not throw. */
async function errorOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (err: unknown) {
    return (err as Error).message;
  }
}

async function newIncident(over: Record<string, unknown> = {}) {
  const [row] = await q<{ id: string }>(
    `insert into kejadian (tanggal, jam, lat, lng, alamat, kecamatan, jenis_objek, penyebab, luas_terdampak_m2, dibuat_oleh, is_dummy)
     values ('2026-11-01', $1, $2, $3, 'Jl. Contoh', 'Contoh', 'bangunan_perumahan', $4, 80, $5, true) returning id`,
    [over["jam"] ?? "19:30", over["lat"] ?? -7.25, over["lng"] ?? 112.75, over["penyebab"] ?? "listrik", U.petugas],
  );
  return row.id;
}

/** Incident with one assessed component (min/awal/max set), submitted and validated. */
async function validateIncident(kejadian_id: string) {
  await as("petugas", () =>
    q(
      `insert into komponen_kerugian (kejadian_id, kategori, keputusan, basis_penilaian, nilai_awal, nilai_min, nilai_max, penilai)
       values ($1, 'bangunan', 'ditaksir', 'verifikasi_lapangan', $2, $3, $4, $5)`,
      [kejadian_id, NILAI_FINAL, NILAI_MIN, NILAI_MAX, U.petugas],
    ),
  );
  await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [kejadian_id]));
  const [komponen] = await q<{ id: string }>(`select id from komponen_kerugian where kejadian_id = $1`, [kejadian_id]);
  await as("validator", () => q(`update komponen_kerugian set nilai_final = $2 where id = $1`, [komponen.id, NILAI_FINAL]));
  await as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [kejadian_id]));
}

/** Publish as validator and return the issued row (incl. the one-time-visible token). */
async function issue(kejadian_id: string): Promise<Issued> {
  const [r] = await as("validator", () => q<Issued>(`select * from terbitkan_berkas($1)`, [kejadian_id]));
  return r;
}

/** Public (anon) verification. */
async function verify(token: string): Promise<VerifyRow> {
  const [r] = await as(null, () => q<VerifyRow>(`select * from verifikasi_berkas($1)`, [token]));
  return r;
}

/** Grant or withdraw the victim's consent as admin; fails loudly if no row was changed. */
async function setConsent(kejadian_id: string, on: boolean) {
  const rows = await as("admin", () =>
    q(
      `update kejadian set persetujuan_korban_pada = ${on ? "now()" : "null"} where id = $1 returning id`,
      [kejadian_id],
    ),
  );
  expect(rows, "consent update must change exactly one row").toHaveLength(1);
}

const expectNoTotals = (v: VerifyRow) => {
  expect(v.total_nilai_min).toBeNull();
  expect(v.total_nilai_final).toBeNull();
  expect(v.total_nilai_max).toBeNull();
};
const expectTotals = (v: VerifyRow) => {
  expect(v.total_nilai_min).toBe(NILAI_MIN);
  expect(v.total_nilai_final).toBe(NILAI_FINAL);
  expect(v.total_nilai_max).toBe(NILAI_MAX);
};

describe("berkas_verifikasi (published verified documents)", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    await migrate(db);

    for (const [name, id] of Object.entries(U)) {
      await q(`insert into auth.users (id, email) values ($1, $2)`, [id, `${name}@test.local`]);
    }
    for (const [name, id] of Object.entries(U)) {
      await q(`update profiles set nama = $1, role = $2 where id = $3`, [name, name, id]);
    }
  });

  it("1. anonymous cannot touch berkas_verifikasi at all", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    await issue(kejadian_id);

    const error = await errorOf(() => as(null, () => q(`select id from berkas_verifikasi`)));
    expect(error).toContain("permission denied");
  });

  it("2. verifikasi_berkas returns only whitelisted columns (no alamat, lat, lng)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { token } = await issue(kejadian_id);

    const row = (await verify(token)) as VerifyRow & Record<string, unknown>;
    expect(row.nomor_berkas).toMatch(/^DPKP-AL-\d{4}-\d{4}$/);
    expect(row.status).toBe("aktif");
    expect(row.peran_validator).toBe("Validator DPKP");
    expect(row.hash_cocok).toBe(true);
    expect(Object.keys(row).sort()).toEqual(
      [
        "diterbitkan_pada", "hash_cocok", "nomor_berkas", "peran_validator", "status",
        "tanggal_validasi", "total_nilai_final", "total_nilai_max", "total_nilai_min",
      ],
    );
  });

  it("3. without victim approval, loss values are not shown", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { token } = await issue(kejadian_id);
    expectNoTotals(await verify(token));
  });

  it("4. with victim approval (given before publishing), loss values ARE shown", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    await setConsent(kejadian_id, true);
    const { token } = await issue(kejadian_id);

    const v = await verify(token);
    expect(v.status).toBe("aktif");
    expect(v.hash_cocok).toBe(true);
    expectTotals(v);
  });

  it("5. hash_cocok becomes false if loss values change after publication", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { token } = await issue(kejadian_id);
    expect((await verify(token)).hash_cocok).toBe(true);

    const [komponen] = await q<{ id: string }>(`select id from komponen_kerugian where kejadian_id = $1`, [kejadian_id]);
    await as("validator", () =>
      q(`update komponen_kerugian set nilai_final = 200000000, alasan_revisi = 'Test change' where id = $1`, [komponen.id]),
    );
    expect((await verify(token)).hash_cocok).toBe(false);
  });

  it("6. record returned cancels active berkas automatically (trigger)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { id: berkas_id } = await issue(kejadian_id);

    let rows = await as("validator", () => q<{ status: string }>(`select status from berkas_verifikasi where id = $1`, [berkas_id]));
    expect(rows[0].status).toBe("aktif");

    await as("validator", () =>
      q(`update kejadian set status = 'dikembalikan', catatan_pengembalian = 'Test' where id = $1`, [kejadian_id]),
    );

    const cancelled = await as("validator", () =>
      q<{ status: string; alasan_batal: string }>(`select status, alasan_batal from berkas_verifikasi where id = $1`, [berkas_id]),
    );
    expect(cancelled[0].status).toBe("dibatalkan");
    expect(cancelled[0].alasan_batal).toBe("Record dikembalikan");
  });

  it("7. only Validator/Admin can publish (petugas cannot)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const error = await errorOf(() => as("petugas", () => q(`select * from terbitkan_berkas($1)`, [kejadian_id])));
    expect(error).toContain("peran_tidak_diizinkan");
  });

  it("8. max one active berkas per kejadian (idempotent publish + unique index)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    const first = await issue(kejadian_id);
    const second = await issue(kejadian_id);
    expect(second.nomor_berkas).toBe(first.nomor_berkas);
    expect(second.token).toBe(first.token);

    const count = await q<{ cnt: number }>(
      `select count(*)::int as cnt from berkas_verifikasi where kejadian_id = $1 and status = 'aktif'`,
      [kejadian_id],
    );
    expect(count[0].cnt).toBe(1);

    // The partial unique index itself, bypassing the RPC (owner insert).
    const error = await errorOf(() =>
      q(
        `insert into berkas_verifikasi (kejadian_id, nomor_berkas, snapshot_hash, status, diterbitkan_oleh)
         values ($1, 'DPKP-AL-9999-0001', 'x', 'aktif', $2)`,
        [kejadian_id, U.validator],
      ),
    );
    expect(error).toMatch(/duplicate key|unique/i);
  });

  it("9. petugas cannot access berkas_verifikasi (SELECT sees nothing; INSERT/UPDATE/DELETE denied)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { id: berkas_id } = await issue(kejadian_id);

    const ownerSelect = await as("validator", () => q(`select id from berkas_verifikasi where id = $1`, [berkas_id]));
    expect(ownerSelect).toHaveLength(1);

    // RLS filters rows; this is not an error.
    const petugasSelect = await as("petugas", () => q(`select id from berkas_verifikasi`));
    expect(petugasSelect).toHaveLength(0);

    const insertError = await errorOf(() =>
      as("petugas", () =>
        q(
          `insert into berkas_verifikasi (kejadian_id, nomor_berkas, snapshot_hash, status, diterbitkan_oleh) values ($1, $2, $3, $4, $5)`,
          [kejadian_id, "TEST-0001", "hash123", "aktif", U.petugas],
        ),
      ),
    );
    expect(insertError).toContain("permission denied for table berkas_verifikasi");

    const updateError = await errorOf(() =>
      as("petugas", () => q(`update berkas_verifikasi set status = 'dibatalkan' where id = $1`, [berkas_id])),
    );
    expect(updateError).toContain("permission denied for table berkas_verifikasi");

    const deleteError = await errorOf(() =>
      as("petugas", () => q(`delete from berkas_verifikasi where id = $1`, [berkas_id])),
    );
    expect(deleteError).toContain("permission denied for table berkas_verifikasi");
  });

  it("10. validator cannot INSERT/UPDATE/DELETE berkas_verifikasi directly (only via RPC)", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { id: berkas_id } = await issue(kejadian_id);

    const insertError = await errorOf(() =>
      as("validator", () =>
        q(
          `insert into berkas_verifikasi (kejadian_id, nomor_berkas, snapshot_hash, status, diterbitkan_oleh) values ($1, $2, $3, $4, $5)`,
          [kejadian_id, "TEST-0002", "hash123", "aktif", U.validator],
        ),
      ),
    );
    expect(insertError).toContain("permission denied");

    const updateError = await errorOf(() =>
      as("validator", () => q(`update berkas_verifikasi set status = 'dibatalkan' where id = $1`, [berkas_id])),
    );
    expect(updateError).toContain("permission denied");

    const deleteError = await errorOf(() =>
      as("validator", () => q(`delete from berkas_verifikasi where id = $1`, [berkas_id])),
    );
    expect(deleteError).toContain("permission denied");
  });

  it("11. anonymous cannot call terbitkan_berkas", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const error = await errorOf(() => as(null, () => q(`select * from terbitkan_berkas($1)`, [kejadian_id])));
    expect(error).toContain("permission denied for function");
  });

  it("12. authenticated can call verifikasi_berkas but cannot SELECT berkas_token", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { token } = await issue(kejadian_id);

    const verifyOk = await as("validator", () => q(`select nomor_berkas from verifikasi_berkas($1)`, [token]));
    expect(verifyOk).toHaveLength(1);

    const error = await errorOf(() => as("validator", () => q(`select token from berkas_token`)));
    expect(error).toContain("permission denied");
  });

  it("13. terbitkan_berkas on an unvalidated incident fails", async () => {
    const kejadian_id = await newIncident();
    const error = await errorOf(() => as("validator", () => q(`select * from terbitkan_berkas($1)`, [kejadian_id])));
    expect(error).toContain("kejadian_belum_tervalidasi");
  });

  it("14. terbitkan_berkas fails if an assessed component lacks nilai_final (second layer)", async () => {
    const kejadian_id = await newIncident();
    await as("petugas", () =>
      q(
        `insert into komponen_kerugian (kejadian_id, kategori, keputusan, basis_penilaian, nilai_awal, penilai)
         values ($1, 'bangunan', 'ditaksir', 'verifikasi_lapangan', 100000000, $2)`,
        [kejadian_id, U.petugas],
      ),
    );
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [kejadian_id]));

    // kejadian_guard blocks this state on the normal path, so force it as the table owner with
    // triggers off. Window kept as small as possible and always restored.
    await db.exec("set session_replication_role = replica");
    try {
      await q(`update kejadian set status = 'divalidasi' where id = $1`, [kejadian_id]);
    } finally {
      await db.exec("set session_replication_role = origin");
    }

    const error = await errorOf(() => as("validator", () => q(`select * from terbitkan_berkas($1)`, [kejadian_id])));
    expect(error).toContain("komponen_belum_final");
  });

  it("15. the public token never appears anywhere in audit_log", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { token } = await issue(kejadian_id);

    // Cancel + reissue so UPDATE audit rows are produced as well.
    const [komponen] = await q<{ id: string }>(`select id from komponen_kerugian where kejadian_id = $1`, [kejadian_id]);
    await as("validator", () =>
      q(`update komponen_kerugian set nilai_final = 200000000, alasan_revisi = 'Audit test' where id = $1`, [komponen.id]),
    );
    const reissued = await issue(kejadian_id);

    for (const t of [token, reissued.token]) {
      const [hit] = await q<{ n: number }>(
        `select count(*)::int as n from audit_log where nilai_baru::text like $1 or nilai_lama::text like $1`,
        [`%${t}%`],
      );
      expect(hit.n).toBe(0);
    }
  });

  it("16. hash covers nilai_aset_diselamatkan and is deterministic", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);

    const hash = async () => (await q<{ h: string }>(`select public.compute_berkas_hash($1) as h`, [kejadian_id]))[0].h;
    const h1 = await hash();
    expect(await hash()).toBe(h1);

    const { token } = await issue(kejadian_id);
    expect((await verify(token)).hash_cocok).toBe(true);

    const updated = await as("admin", () =>
      q(`update kejadian set nilai_aset_diselamatkan = 500000000 where id = $1 returning id`, [kejadian_id]),
    );
    expect(updated, "the UPDATE must actually change a row").toHaveLength(1);

    expect(await hash()).not.toBe(h1);
    expect((await verify(token)).hash_cocok).toBe(false);
  });

  it("17. second terbitkan_berkas with changed data cancels the old berkas and publishes a new one", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const first = await issue(kejadian_id);

    const status = async (id: string) =>
      (await q<{ status: string }>(`select status from berkas_verifikasi where id = $1`, [id]))[0].status;
    expect(await status(first.id)).toBe("aktif");

    const [komponen] = await q<{ id: string }>(`select id from komponen_kerugian where kejadian_id = $1`, [kejadian_id]);
    await as("validator", () =>
      q(`update komponen_kerugian set nilai_final = 200000000, alasan_revisi = 'Test revision' where id = $1`, [komponen.id]),
    );

    const second = await issue(kejadian_id);
    expect(await status(first.id)).toBe("dibatalkan");
    expect(await status(second.id)).toBe("aktif");
    expect(second.nomor_berkas).not.toBe(first.nomor_berkas);
    expect(second.token).not.toBe(first.token);

    // The old token now reports a cancelled berkas.
    expect((await verify(first.token)).status).toBe("dibatalkan");
  });

  it("18. leaving divalidasi/ditutup cancels the active berkas and it is not restored", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { id: berkas_id } = await issue(kejadian_id);

    const status = async () =>
      (await q<{ status: string }>(`select status from berkas_verifikasi where id = $1`, [berkas_id]))[0].status;
    expect(await status()).toBe("aktif");

    await as("validator", () =>
      q(`update kejadian set status = 'dikembalikan', catatan_pengembalian = 'Test' where id = $1`, [kejadian_id]),
    );
    expect(await status()).toBe("dibatalkan");

    await as("petugas", () => q(`update kejadian set status = 'diajukan', catatan_pengembalian = null where id = $1`, [kejadian_id]));
    await as("validator", () => q(`update kejadian set status = 'divalidasi' where id = $1`, [kejadian_id]));
    expect(await status()).toBe("dibatalkan");
  });

  it("19. loss totals follow the victim's consent live, and need an active berkas with a matching hash", async () => {
    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { token } = await issue(kejadian_id);

    // No consent yet.
    expectNoTotals(await verify(token));

    // Consent given AFTER publishing takes effect without republishing.
    await setConsent(kejadian_id, true);
    let v = await verify(token);
    expect(v.status).toBe("aktif");
    expect(v.hash_cocok).toBe(true);
    expectTotals(v);

    // Consent withdrawn: totals disappear immediately.
    await setConsent(kejadian_id, false);
    expectNoTotals(await verify(token));

    // Consent back on; data changes after publishing: hash mismatch hides totals even with consent.
    await setConsent(kejadian_id, true);
    expectTotals(await verify(token));
    const [komponen] = await q<{ id: string }>(`select id from komponen_kerugian where kejadian_id = $1`, [kejadian_id]);
    await as("validator", () =>
      q(`update komponen_kerugian set nilai_final = 200000000, alasan_revisi = 'Perubahan setelah terbit' where id = $1`, [komponen.id]),
    );
    v = await verify(token);
    expect(v.hash_cocok).toBe(false);
    expectNoTotals(v);

    // Record returned: berkas cancelled, totals stay hidden.
    await as("validator", () =>
      q(`update kejadian set status = 'dikembalikan', catatan_pengembalian = 'Cek ulang' where id = $1`, [kejadian_id]),
    );
    v = await verify(token);
    expect(v.status).toBe("dibatalkan");
    expectNoTotals(v);
  });

  it("20. migration 000600 can be applied a second time without error and keeps working", async () => {
    const file = migrationFiles.find((f) => f.startsWith("20261209000600"));
    expect(file, "migration 20261209000600 must exist").toBeDefined();
    await db.exec(read(`migrations/${file}`));

    const kejadian_id = await newIncident();
    await validateIncident(kejadian_id);
    const { token } = await issue(kejadian_id);
    const v = await verify(token);
    expect(v.status).toBe("aktif");
    expect(v.hash_cocok).toBe(true);
  });

  it("21. unknown or malformed tokens report 'tidak_ditemukan' and leak nothing", async () => {
    const unknown64 = "a".repeat(64);
    for (const t of [unknown64, "short", ""]) {
      const v = await verify(t);
      expect(v.status).toBe("tidak_ditemukan");
      expect(v.nomor_berkas).toBeNull();
      expect(v.hash_cocok).toBeNull();
      expectNoTotals(v);
    }
  });
});
