/**
 * Tests for the AI photo description queue (ai_job) and suggestions (ai_saran).
 * - A photo insert enqueues exactly one job; retries do not duplicate it
 * - Access: anon sees nothing; only people who can see the record see its jobs and suggestions
 * - Clients cannot create, delete or rewrite AI output; they can only review it
 * - Review: who and when come from the server, edits keep the officer's own version, and it is audited
 * - A suggestion can never carry a damage level or a monetary value
 * - Worker claim: service-role only, 3 attempts, stuck jobs are retaken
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
  admin: "00000000-0000-0000-0000-000000000005",
};
const ROLE_OF: Record<keyof typeof U, string> = { petugas: "petugas", petugas2: "petugas", validator: "validator", admin: "admin" };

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

const DESKRIPSI = { temuan: ["atap berlubang"], atap: 1, dinding: 0, bukaan: 0, struktur: 0, jelaga: 1, terlihat: 2, cakupan: "seluruh" };

let db: PGlite;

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
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
async function errorOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (err: unknown) {
    return (err as Error).message;
  }
}

async function newIncident() {
  const [row] = await q<{ id: string }>(
    `insert into kejadian (tanggal, jam, lat, lng, alamat, kecamatan, jenis_objek, penyebab, luas_terdampak_m2, dibuat_oleh, is_dummy)
     values ('2026-11-01', '19:30', -7.25, 112.75, 'Jl. Contoh', 'Contoh', 'bangunan_perumahan', 'listrik', 80, $1, true) returning id`,
    [U.petugas],
  );
  return row.id;
}

/** Photo (the trigger enqueues its job) plus a finished suggestion, as the worker would write it. */
async function photoWithSuggestion(kejadian_id: string) {
  const [foto] = await q<{ id: string }>(
    `insert into foto_bukti (kejadian_id, storage_path, diunggah_oleh) values ($1, $2, $3) returning id`,
    [kejadian_id, `k/${Math.random()}.jpg`, U.petugas],
  );
  const [job] = await q<{ id: string }>(`select id from ai_job where foto_id = $1`, [foto.id]);
  await q(`update ai_job set status = 'selesai', selesai_pada = now() where id = $1`, [job.id]);
  const [saran] = await q<{ id: string }>(
    `insert into ai_saran (job_id, foto_id, kejadian_id, model, prompt_versi, hasil) values ($1,$2,$3,'m','desc-v1',$4) returning id`,
    [job.id, foto.id, kejadian_id, JSON.stringify(DESKRIPSI)],
  );
  return { fotoId: foto.id, jobId: job.id, saranId: saran.id };
}

describe("ai_job / ai_saran", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    for (const f of migrationFiles) await db.exec(read(`migrations/${f}`));
    for (const [name, id] of Object.entries(U)) {
      await q(`insert into auth.users (id, email) values ($1, $2)`, [id, `${name}@test.local`]);
      await q(`insert into profiles (id, nama, role) values ($1, $2, $3)`, [id, name, ROLE_OF[name as keyof typeof U]]);
    }
  });

  it("1. a photo insert enqueues exactly one job, and enqueueing twice does not duplicate it", async () => {
    const k = await newIncident();
    const [foto] = await q<{ id: string }>(`insert into foto_bukti (kejadian_id, storage_path) values ($1,'k/a.jpg') returning id`, [k]);
    expect(await q(`select 1 from ai_job where foto_id = $1`, [foto.id])).toHaveLength(1);
    const dup = await errorOf(() => q(`insert into ai_job (foto_id, kejadian_id) values ($1,$2)`, [foto.id, k]));
    expect(dup).toContain("ai_job_foto_jenis_uk");
  });

  it("2. anon sees nothing; the owner, a validator and an admin see it; another officer does not", async () => {
    const k = await newIncident();
    await photoWithSuggestion(k);
    expect(await errorOf(() => as(null, () => q(`select id from ai_saran`)))).toContain("permission denied");
    expect(await as("petugas", () => q(`select id from ai_saran where kejadian_id = $1`, [k]))).toHaveLength(1);
    // Drafts stay private to their author; reviewers see the record once it is submitted.
    expect(await as("validator", () => q(`select id from ai_saran where kejadian_id = $1`, [k]))).toHaveLength(0);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [k]));
    expect(await as("validator", () => q(`select id from ai_saran where kejadian_id = $1`, [k]))).toHaveLength(1);
    expect(await as("admin", () => q(`select id from ai_job where kejadian_id = $1`, [k]))).toHaveLength(1);
    expect(await as("petugas2", () => q(`select id from ai_saran where kejadian_id = $1`, [k]))).toHaveLength(0);
    expect(await as("petugas2", () => q(`select id from ai_job where kejadian_id = $1`, [k]))).toHaveLength(0);
  });

  it("3. clients cannot create, delete or rewrite AI output", async () => {
    const k = await newIncident();
    const { jobId, saranId, fotoId } = await photoWithSuggestion(k);
    const insJob = await errorOf(() => as("admin", () => q(`insert into ai_job (foto_id, kejadian_id, jenis) values ($1,$2,'deskripsi_foto')`, [fotoId, k])));
    expect(insJob).toContain("permission denied");
    expect(await errorOf(() => as("petugas", () => q(`delete from ai_saran where id = $1`, [saranId])))).toContain("permission denied");
    expect(await errorOf(() => as("petugas", () => q(`update ai_saran set hasil = '{}' where id = $1`, [saranId])))).toContain("permission denied");
    expect(await errorOf(() => as("petugas", () => q(`update ai_job set status = 'gagal' where id = $1`, [jobId])))).toContain("permission denied");
  });

  it("4. a suggestion can never carry a level or a monetary value", async () => {
    const k = await newIncident();
    const [foto] = await q<{ id: string }>(`insert into foto_bukti (kejadian_id, storage_path) values ($1,'k/c.jpg') returning id`, [k]);
    const [job] = await q<{ id: string }>(`select id from ai_job where foto_id = $1`, [foto.id]);
    const insert = (hasil: unknown) =>
      q(`insert into ai_saran (job_id, foto_id, kejadian_id, model, prompt_versi, hasil) values ($1,$2,$3,'m','v',$4)`, [job.id, foto.id, k, JSON.stringify(hasil)]);

    for (const key of ["tingkat", "persen", "nilai", "nilai_min", "nilai_max", "nilai_final", "rupiah"]) {
      const err = await errorOf(() => insert({ ...DESKRIPSI, [key]: 1 }));
      expect(err, key).toContain("ai_saran_hanya_deskripsi");
    }
    expect(await errorOf(() => insert(DESKRIPSI))).toBeNull(); // the clean description is accepted
  });

  it("5. review: reviewer and time come from the server, an edit keeps the officer's version, and it is audited", async () => {
    const k = await newIncident();
    const { saranId } = await photoWithSuggestion(k);

    await as("petugas", () => q(`update ai_saran set keputusan = 'diterima' where id = $1`, [saranId]));
    const [r1] = await q<{ keputusan: string; ditinjau_oleh: string; ditinjau_pada: string | null }>(`select * from ai_saran where id = $1`, [saranId]);
    expect(r1.keputusan).toBe("diterima");
    expect(r1.ditinjau_oleh).toBe(U.petugas);
    expect(r1.ditinjau_pada).not.toBeNull();

    await as("petugas", () =>
      q(`update ai_saran set keputusan = 'diubah', hasil_petugas = $2 where id = $1`, [saranId, JSON.stringify({ ...DESKRIPSI, atap: 2 })]),
    );
    const [r2] = await q<{ hasil: typeof DESKRIPSI; hasil_petugas: typeof DESKRIPSI }>(`select hasil, hasil_petugas from ai_saran where id = $1`, [saranId]);
    expect(r2.hasil.atap).toBe(1); // the model's output is untouched
    expect(r2.hasil_petugas.atap).toBe(2);

    const audit = await q<{ user_id: string }>(`select user_id from audit_log where tabel = 'ai_saran' and record_id = $1 and aksi = 'UPDATE'`, [saranId]);
    expect(audit.length).toBeGreaterThanOrEqual(2);
    expect(audit.every((a) => a.user_id === U.petugas)).toBe(true);
  });

  it("6. 'diubah' needs the officer's own version; going back to unreviewed clears the reviewer", async () => {
    const k = await newIncident();
    const { saranId } = await photoWithSuggestion(k);
    expect(await errorOf(() => as("petugas", () => q(`update ai_saran set keputusan = 'diubah' where id = $1`, [saranId])))).not.toBeNull();
    await as("petugas", () => q(`update ai_saran set keputusan = 'ditolak' where id = $1`, [saranId]));
    await as("petugas", () => q(`update ai_saran set keputusan = 'belum_ditinjau' where id = $1`, [saranId]));
    const [r] = await q<{ ditinjau_oleh: string | null; ditinjau_pada: string | null }>(`select ditinjau_oleh, ditinjau_pada from ai_saran where id = $1`, [saranId]);
    expect(r.ditinjau_oleh).toBeNull();
    expect(r.ditinjau_pada).toBeNull();
  });

  it("7. nobody but the owning officer (or admin) can review, and only while the record is editable", async () => {
    const k = await newIncident();
    const { saranId } = await photoWithSuggestion(k);
    const other = await as("petugas2", () => q(`update ai_saran set keputusan = 'diterima' where id = $1 returning id`, [saranId]));
    expect(other).toHaveLength(0);
    const val = await as("validator", () => q(`update ai_saran set keputusan = 'diterima' where id = $1 returning id`, [saranId]));
    expect(val).toHaveLength(0);
    await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1`, [k]));
    const locked = await as("petugas", () => q(`update ai_saran set keputusan = 'diterima' where id = $1 returning id`, [saranId]));
    expect(locked).toHaveLength(0);
  });

  it("8. worker claim is not callable by clients", async () => {
    for (const user of ["petugas", "admin", null] as const) {
      expect(await errorOf(() => as(user, () => q(`select * from ai_klaim_job(5)`))), String(user)).toContain("permission denied");
    }
  });

  it("9. worker claim takes due jobs, retries up to 3 times, then gives up; stuck jobs are retaken", async () => {
    await q(`delete from ai_job`);
    const k = await newIncident();
    const [foto] = await q<{ id: string }>(`insert into foto_bukti (kejadian_id, storage_path) values ($1,'k/w.jpg') returning id`, [k]);

    const first = await q<{ status: string; percobaan: number }>(`select * from ai_klaim_job(5)`);
    expect(first).toHaveLength(1);
    expect(first[0].status).toBe("berjalan");
    expect(first[0].percobaan).toBe(1);
    expect(await q(`select * from ai_klaim_job(5)`)).toHaveLength(0); // already running, not stuck yet

    await q(`update ai_job set dimulai_pada = now() - interval '11 minutes' where foto_id = $1`, [foto.id]);
    expect((await q<{ percobaan: number }>(`select * from ai_klaim_job(5)`))[0].percobaan).toBe(2);

    await q(`update ai_job set status = 'menunggu', dijadwalkan_pada = now() + interval '1 hour' where foto_id = $1`, [foto.id]);
    expect(await q(`select * from ai_klaim_job(5)`)).toHaveLength(0); // backed off

    await q(`update ai_job set dijadwalkan_pada = now(), percobaan = 3 where foto_id = $1`, [foto.id]);
    expect(await q(`select * from ai_klaim_job(5)`)).toHaveLength(0);
    const [done] = await q<{ status: string; alasan: string }>(`select status, alasan from ai_job where foto_id = $1`, [foto.id]);
    expect(done.status).toBe("gagal");
    expect(done.alasan).toContain("batas percobaan");
  });

  it("10. a failed AI run never blocks the record: submitting works with jobs still waiting or failed", async () => {
    const k = await newIncident();
    await q(`insert into foto_bukti (kejadian_id, storage_path) values ($1,'k/b.jpg')`, [k]);
    await q(`update ai_job set status = 'gagal' where kejadian_id = $1`, [k]);
    const rows = await as("petugas", () => q(`update kejadian set status = 'diajukan' where id = $1 returning status`, [k]));
    expect(rows).toHaveLength(1);
  });
});
