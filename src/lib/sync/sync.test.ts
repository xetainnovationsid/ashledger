import "fake-indexeddb/auto";
import Dexie from "dexie";
import { beforeEach, describe, expect, it } from "vitest";
import { emptyComponent, type ComponentDraft } from "../calc/assess";
import { buildDemoIncidents } from "../demo-seed";
import { addFoto, createDraft, db, emptyKejadian, resetDbForTests, saveKejadian, type KejadianLocal } from "../db/local";
import { ensureReferenceSeeded } from "../db/reference-store";
import { ajukan, kembalikan, tetapkanNilaiFinal, tutup, validasi, type ActorR } from "../db/workflow";
import { PLACEHOLDER_REFERENCE as REF } from "../ref/placeholder";
import { DraftConflictError, pendingRecords, pushRecord, resolveConflict, runSync, type DraftSyncResult, type FotoUpload, type KomentarRow, type RemoteStore, type SyncActor } from "./engine";
import { fromBundle, kolomFromSql, kolomToSql, statusPath, toKejadianRow, toKomponenRows, type KomponenRow, type RemoteBundle } from "./mappers";

const PET: ActorR = { userId: "11111111-1111-4111-8111-111111111111", nama: "Petugas Uji", role: "petugas" };
const VAL: ActorR = { userId: "22222222-2222-4222-8222-222222222222", nama: "Validator Uji", role: "validator" };

// ------------------------------------------------------------------ fake server (mimics the database rules)

class FakeServer {
  rows = new Map<string, { row: RemoteBundle["row"]; komponen: Map<string, KomponenRow>; version: number }>();
  requests = new Map<string, { recordId: string; version: number }>();
  fotos: FotoUpload[] = [];
  komentar: KomentarRow[] = [];
  failFor = new Set<string>();
  failUpload = false;
  clock = 0;
  bundle(id: string): RemoteBundle | null {
    const r = this.rows.get(id);
    return r ? { row: structuredClone(r.row), komponen: [...r.komponen.values()].map((c) => structuredClone(c)), stamp: String(r.version), serverRevision: r.version } : null;
  }
  bump(id: string) {
    const r = this.rows.get(id)!;
    r.version = ++this.clock;
    r.row.sync_revision = r.version;
  }
}

const EDGES: Record<string, string[]> = { draft: ["diajukan"], diajukan: ["divalidasi", "dikembalikan"], dikembalikan: ["diajukan"], divalidasi: ["ditutup", "dikembalikan"], ditutup: [] };

class FakeRemote implements RemoteStore {
  afterDraftSync: (() => Promise<void>) | null = null;
  constructor(private s: FakeServer, private who: ActorR) {}
  async fetch(id: string) {
    const b = this.s.bundle(id);
    return b && (b.row.status !== "draft" || b.row.dibuat_oleh === this.who.userId) ? b : null;
  }
  async syncDraft(b: RemoteBundle, expectedRevision: number, requestId: string): Promise<DraftSyncResult> {
    if (this.s.failFor.has(b.row.id)) throw new Error("server sedang sibuk");
    if (b.row.dibuat_oleh !== this.who.userId || b.row.status !== "draft") throw new Error("draft_sync_forbidden");
    let current = this.s.rows.get(b.row.id);
    const previous = this.s.requests.get(requestId);
    if (current && previous) {
      if (previous.recordId !== b.row.id) throw new Error("draft_sync_request_reused");
      if (current.version !== previous.version) throw new DraftConflictError();
      return { serverRevision: current.version, stamp: String(current.version) };
    }
    if (current && current.row.status !== "draft") throw new Error("draft_sync_not_draft");
    if ((current?.version ?? 0) !== expectedRevision) throw new DraftConflictError();
    if (!current) {
      current = { row: structuredClone(b.row), komponen: new Map(), version: 0 };
      this.s.rows.set(b.row.id, current);
    } else {
      current.row = { ...structuredClone(b.row), status: "draft", sync_revision: current.version };
    }
    for (const component of b.komponen) {
      current.komponen.set(component.id, structuredClone(component));
    }
    for (const id of current.komponen.keys()) {
      if (!b.komponen.some((component) => component.id === id)) current.komponen.delete(id);
    }
    this.s.bump(b.row.id);
    this.s.requests.set(requestId, { recordId: b.row.id, version: current.version });
    await this.afterDraftSync?.();
    return { serverRevision: current.version, stamp: String(current.version) };
  }
  async createDraft(b: RemoteBundle) {
    if (this.s.failFor.has(b.row.id)) throw new Error("server sedang sibuk");
    if (b.row.status !== "draft") throw new Error("record_baru_harus_draft");
    for (const c of b.komponen) {
      if (c.keputusan === "ditaksir" && (!c.basis_penilaian || c.nilai_awal === null || !c.penilai)) throw new Error("komponen_ditaksir_lengkap");
    }
    this.s.rows.set(b.row.id, { row: structuredClone(b.row), komponen: new Map(b.komponen.map((c) => [c.id, structuredClone(c)])), version: 0 });
    this.s.bump(b.row.id);
  }
  async updateFields(b: RemoteBundle) {
    const r = this.s.rows.get(b.row.id)!;
    if (!["draft", "dikembalikan"].includes(r.row.status)) throw new Error("row-level security");
    r.row = { ...structuredClone(b.row), status: r.row.status };
    for (const c of b.komponen) r.komponen.set(c.id, { ...structuredClone(c), nilai_final: r.komponen.get(c.id)?.nilai_final ?? null, validator: r.komponen.get(c.id)?.validator ?? null, validator_nama: r.komponen.get(c.id)?.validator_nama ?? null });
    this.s.bump(b.row.id);
  }
  async transition(id: string, to: string, extra: { catatan_pengembalian: string | null }) {
    const r = this.s.rows.get(id)!;
    if (!EDGES[r.row.status].includes(to)) throw new Error("transisi_status_tidak_valid");
    if (to === "divalidasi" && [...r.komponen.values()].some((c) => c.keputusan === "ditaksir" && c.nilai_final === null)) throw new Error("validasi_ditolak");
    if (to === "dikembalikan" && !extra.catatan_pengembalian) throw new Error("komentar_pengembalian_wajib");
    r.row.status = to as never;
    r.row.catatan_pengembalian = to === "dikembalikan" ? extra.catatan_pengembalian : null;
    this.s.bump(id);
  }
  async finalize(komponenId: string, v: { nilai_final: number; alasan_revisi: string | null }) {
    for (const [id, r] of this.s.rows) {
      const c = r.komponen.get(komponenId);
      if (!c) continue;
      if (!["diajukan", "divalidasi"].includes(r.row.status)) throw new Error("row-level security");
      if (this.who.role !== "validator") throw new Error("hanya_validator_boleh_menetapkan_nilai_final");
      if (c.penilai === this.who.userId) throw new Error("komponen_validator_bukan_penilai");
      if (v.nilai_final !== c.nilai_awal && !v.alasan_revisi) throw new Error("komponen_revisi_beralasan");
      Object.assign(c, { nilai_final: v.nilai_final, alasan_revisi: v.alasan_revisi, validator: this.who.userId, validator_nama: this.who.nama, tanggal_validasi: "2026-11-02T00:00:00Z" });
      this.s.bump(id);
      return;
    }
    throw new Error("komponen tidak ada");
  }
  async uploadFoto(f: FotoUpload) {
    if (this.s.failUpload) throw new Error("jaringan terputus");
    this.s.fotos.push({ ...f });
  }
  async addKomentar(rows: KomentarRow[]) { this.s.komentar.push(...rows); }
  async komponenIds() {
    const out = new Map<string, string[]>();
    for (const r of this.s.rows.values()) {
      if (r.row.status === "draft" && r.row.dibuat_oleh !== this.who.userId) continue;
      if (r.komponen.size > 0) out.set(r.row.id, [...r.komponen.keys()]);
    }
    return out;
  }
  async changedSince(cursor: string | null) {
    const from = cursor ? Number(cursor) : 0;
    const items = [...this.s.rows.values()]
      .filter((r) => r.version > from && (r.row.status !== "draft" || r.row.dibuat_oleh === this.who.userId))
      .map((r) => this.s.bundle(r.row.id)!);
    return { items, cursor: String(this.s.clock) };
  }
}

const asSync = (a: ActorR): SyncActor => ({ userId: a.userId as string, role: a.role });

// ------------------------------------------------------------------ helpers

const building = (): ComponentDraft => ({
  ...emptyComponent(crypto.randomUUID(), "bangunan"),
  luasM2: 100, kelasBangunan: "Hunian sederhana", umurTahun: 10, tingkat: "sedang", basis: "verifikasi_lapangan",
});

async function useDevice(name: string) {
  resetDbForTests(name);
  await ensureReferenceSeeded();
}

async function submittedRecord(): Promise<string> {
  const id = await createDraft(PET);
  const k = (await db().kejadian.get(id)) as KejadianLocal;
  await saveKejadian({
    ...k, jam: "19:30", lat: -7.25, lng: 112.75, luasTerdampakM2: 100, penyebab: "listrik", alamat: "Jl. Contoh (dummy)",
    kecamatan: "Gubeng", komponen: [building()],
  }, PET);
  await ajukan(id, REF, PET);
  return id;
}

beforeEach(async () => {
  for (const n of ["dev-a", "dev-b"]) { resetDbForTests(n); await Dexie.delete(n); }
});

// ------------------------------------------------------------------ tests

describe("mappers", () => {
  it("maps recorded-reason keys between local names and column names", () => {
    expect(kolomToSql({ luasTerdampakM2: "kendaraan", jam: "x" })).toEqual({ luas_terdampak_m2: "kendaraan", jam: "x" });
    expect(kolomFromSql({ luas_terdampak_m2: "kendaraan", jam: "x" })).toEqual({ luasTerdampakM2: "kendaraan", jam: "x" });
  });

  it("finds the shortest legal status path, or none when the server is ahead", () => {
    expect(statusPath("draft", "diajukan")).toEqual(["diajukan"]);
    expect(statusPath("draft", "ditutup")).toEqual(["diajukan", "divalidasi", "ditutup"]);
    expect(statusPath("dikembalikan", "divalidasi")).toEqual(["diajukan", "divalidasi"]);
    expect(statusPath("diajukan", "diajukan")).toEqual([]);
    expect(statusPath("divalidasi", "diajukan")).toEqual(["dikembalikan", "diajukan"]); // legal, but the stamp check flags it first
    expect(statusPath("ditutup", "diajukan")).toBeNull();
    expect(statusPath("ditutup", "draft")).toBeNull();
  });

  it("round-trips a submitted record through rows without losing input", async () => {
    await useDevice("dev-a");
    const id = await submittedRecord();
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    const bundle: RemoteBundle = { row: toKejadianRow(k), komponen: toKomponenRows(k), stamp: "7", serverRevision: 7 };
    expect(bundle.row.meta.penilai).toBe("Petugas Uji");
    expect(bundle.komponen[0]).toMatchObject({ basis_penilaian: "verifikasi_lapangan", penilai: PET.userId, nilai_final: null, validator: null });
    expect(bundle.komponen[0].nilai_awal).toBeGreaterThan(0);
    const back = fromBundle(bundle, null);
    expect(back.komponen[0]).toMatchObject({ luasM2: 100, kelasBangunan: "Hunian sederhana", umurTahun: 10, tingkat: "sedang" });
    expect(back).toMatchObject({ tanggal: k.tanggal, jam: "19:30", jenisObjek: k.jenisObjek, status: "diajukan", syncState: "tersinkron", remoteStamp: "7" });
    expect(back.snapshot?.refLabel).toBe(k.snapshot?.refLabel);
  });

  it("carries the kelurahan in meta, and reads records saved before it existed as blank", async () => {
    await useDevice("dev-a");
    const id = await submittedRecord();
    const k = { ...((await db().kejadian.get(id)) as KejadianLocal), kecamatan: "Dukuh Pakis", kelurahan: "Dukuh Kupang" };
    const row = toKejadianRow(k);
    expect(row.meta.kelurahan).toBe("Dukuh Kupang");
    expect(fromBundle({ row, komponen: toKomponenRows(k), stamp: "1", serverRevision: 1 }, null).kelurahan).toBe("Dukuh Kupang");
    const old = { ...row, meta: { taksirCepat: false, penilai: "Petugas Uji", penilaiId: null, snapshot: null } };
    expect(fromBundle({ row: old, komponen: toKomponenRows(k), stamp: "1", serverRevision: 1 }, null).kelurahan).toBe("");
  });
});

describe("sync engine", () => {
  it("queues owner drafts and submitted real records but excludes demo data", async () => {
    await useDevice("dev-a");
    const draftId = await createDraft(PET);
    const seeded = buildDemoIncidents(REF, new Date().toISOString());
    await db().kejadian.bulkPut(seeded.map((k) => ({ ...k, syncState: "menunggu" as const })));
    const id = await submittedRecord();
    expect((await pendingRecords(PET.userId)).map((k) => k.id).sort()).toEqual([draftId, id].sort());
    expect((await pendingRecords(VAL.userId)).map((k) => k.id)).not.toContain(draftId);
  });

  it("syncs a dirty draft with stable IDs and an idempotent retry", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({ ...k, alamat: "Lokasi contoh", komponen: [building()] }, PET);
    const server = new FakeServer();

    const first = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(first).toMatchObject({ pushed: 1, conflicts: 0, errors: 0 });
    expect(server.rows.get(id)?.row.status).toBe("draft");
    expect(server.rows.get(id)?.komponen.size).toBe(1);
    expect([...server.rows.keys()]).toEqual([id]);
    const synced = (await db().kejadian.get(id)) as KejadianLocal;
    expect(synced).toMatchObject({ syncState: "tersinkron", serverRevision: 1, syncError: null });

    const retry = await runSync(new FakeRemote(server, PET), asSync(PET), first.cursor);
    expect(retry).toMatchObject({ pushed: 0, conflicts: 0, errors: 0 });
    expect(server.rows.size).toBe(1);
    expect(server.rows.get(id)?.komponen.size).toBe(1);
  });

  it("keeps syncing a draft that is edited after a sync ran, without a false conflict", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    // The wizard opens with this copy and keeps it in memory while the officer types.
    const inEditor = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({ ...inEditor, alamat: "Jl. Contoh" }, PET);
    const server = new FakeServer();
    const remote = new FakeRemote(server, PET);

    const first = await runSync(remote, asSync(PET), null);
    expect(first).toMatchObject({ pushed: 1, conflicts: 0, errors: 0 });

    // A sync ran while the editor was open; the officer keeps typing and autosave stores the in-memory copy.
    await saveKejadian({ ...inEditor, alamat: "Jl. Contoh", kecamatan: "Gubeng", jam: "22:42" }, PET);
    const second = await runSync(remote, asSync(PET), first.cursor);

    expect(second).toMatchObject({ pushed: 1, conflicts: 0, errors: 0 });
    expect(server.rows.get(id)?.row).toMatchObject({ kecamatan: "Gubeng", jam: "22:42" });
    expect(await db().kejadian.get(id)).toMatchObject({ syncState: "tersinkron", serverRevision: 2 });
  });

  it("retries a draft after a network failure without creating a duplicate", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    const server = new FakeServer();
    const remote = new FakeRemote(server, PET);
    server.failFor.add(id);

    const first = await runSync(remote, asSync(PET), null);
    expect(first).toMatchObject({ pushed: 0, errors: 1 });
    expect((await db().kejadian.get(id)) as KejadianLocal).toMatchObject({ syncState: "menunggu", syncError: "server sedang sibuk" });
    expect(server.rows.size).toBe(0);

    server.failFor.clear();
    const retry = await runSync(remote, asSync(PET), first.cursor);
    expect(retry).toMatchObject({ pushed: 1, errors: 0 });
    expect(server.rows.size).toBe(1);
    expect((await db().kejadian.get(id)) as KejadianLocal).toMatchObject({ syncState: "tersinkron", syncError: null });
  });

  it("drops a component deleted on the server, which changes no updated_at, on the next pull", async () => {
    await useDevice("dev-a");
    const id = await submittedRecord();
    const server = new FakeServer();
    const remote = new FakeRemote(server, PET);
    const first = await runSync(remote, asSync(PET), null);
    expect(first.errors).toBe(0);
    expect(((await db().kejadian.get(id)) as KejadianLocal).komponen).toHaveLength(1);

    // Someone deletes the component straight in the database: no row's updated_at (here: version) moves.
    server.rows.get(id)!.komponen.clear();
    const second = await runSync(remote, asSync(PET), first.cursor);

    expect(second).toMatchObject({ pushed: 0, conflicts: 0, errors: 0 });
    expect(second.pulled).toBe(1);
    expect(await db().kejadian.get(id)).toMatchObject({ komponen: [], syncState: "tersinkron" });
  });

  it("re-reads nothing when every synced record already matches the server's components", async () => {
    await useDevice("dev-a");
    await submittedRecord();
    const server = new FakeServer();
    const remote = new FakeRemote(server, PET);
    const first = await runSync(remote, asSync(PET), null);
    expect((await runSync(remote, asSync(PET), first.cursor)).pulled).toBe(0);
  });

  it("keeps a newer local revision dirty when an earlier revision finishes syncing", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    const server = new FakeServer();
    const remote = new FakeRemote(server, PET);
    let changed = false;
    remote.afterDraftSync = async () => {
      if (changed) return;
      changed = true;
      const current = (await db().kejadian.get(id)) as KejadianLocal;
      await saveKejadian({ ...current, alamat: "Perubahan saat request berjalan" }, PET);
    };

    const first = await runSync(remote, asSync(PET), null);
    let local = (await db().kejadian.get(id)) as KejadianLocal;
    expect(local).toMatchObject({ syncState: "menunggu", alamat: "Perubahan saat request berjalan" });
    expect(server.rows.get(id)?.row.alamat).not.toBe("Perubahan saat request berjalan");

    remote.afterDraftSync = null;
    await runSync(remote, asSync(PET), first.cursor);
    local = (await db().kejadian.get(id)) as KejadianLocal;
    expect(local).toMatchObject({ syncState: "tersinkron", alamat: "Perubahan saat request berjalan" });
    expect(server.rows.get(id)?.row.alamat).toBe("Perubahan saat request berjalan");
  });

  it("pushes a submitted record with components and photos, then settles", async () => {
    await useDevice("dev-a");
    const id = await submittedRecord();
    await addFoto({ kejadianId: id, komponenId: null, keterangan: "Foto lokasi", blob: new Blob(["x"]) }, PET).catch(() => {});
    const server = new FakeServer();
    const r1 = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(r1).toMatchObject({ pushed: 1, conflicts: 0, errors: 0 });
    expect(server.rows.get(id)?.row.status).toBe("diajukan");
    expect(server.rows.get(id)?.komponen.size).toBe(1);
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    expect(k).toMatchObject({ syncState: "tersinkron", syncError: null });
    expect(k.remoteStamp).toBe(server.bundle(id)!.stamp);

    const r2 = await runSync(new FakeRemote(server, PET), asSync(PET), r1.cursor);
    expect(r2).toMatchObject({ pushed: 0, pulled: 0, conflicts: 0 });
  });

  it("uploads photos taken before submission exactly once", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    await addFoto({ kejadianId: id, komponenId: null, keterangan: "Nota", blob: new Blob(["jpg"]) }, PET);
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({
      ...k, jam: "10:00", lat: -7.2, lng: 112.7, luasTerdampakM2: 10, penyebab: "listrik", komponen: [building()],
    }, PET);
    await ajukan(id, REF, PET);
    const server = new FakeServer();
    await runSync(new FakeRemote(server, PET), asSync(PET), null);
    await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(server.fotos).toHaveLength(1);
    expect(server.fotos[0].keterangan).toBe("Nota");
  });

  it("uploads a draft's photo while the record is still a draft, once", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    await addFoto({ kejadianId: id, komponenId: null, keterangan: "Kondisi Rumah", blob: new Blob(["jpg"]) }, PET);
    const server = new FakeServer();

    const first = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(first).toMatchObject({ conflicts: 0, errors: 0 });
    expect(server.rows.get(id)?.row.status).toBe("draft");
    expect(server.fotos.map((f) => f.keterangan)).toEqual(["Kondisi Rumah"]);
    expect((await db().foto.where("kejadianId").equals(id).toArray())[0].synced).toBe(true);

    await runSync(new FakeRemote(server, PET), asSync(PET), first.cursor);
    expect(server.fotos).toHaveLength(1);
  });

  it("sends a photo added to a draft that was already synced, with no data change", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({ ...k, alamat: "Jl. Contoh" }, PET);
    const server = new FakeServer();
    const first = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(server.fotos).toHaveLength(0);

    await addFoto({ kejadianId: id, komponenId: null, keterangan: "Fasad", blob: new Blob(["jpg"]) }, PET);
    const second = await runSync(new FakeRemote(server, PET), asSync(PET), first.cursor);
    expect(second).toMatchObject({ conflicts: 0, errors: 0 });
    expect(server.fotos.map((f) => f.keterangan)).toEqual(["Fasad"]);

    await runSync(new FakeRemote(server, PET), asSync(PET), second.cursor);
    expect(server.fotos).toHaveLength(1);
  });

  it("keeps a draft photo pending when the upload fails and sends it on retry without a conflict", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    await addFoto({ kejadianId: id, komponenId: null, keterangan: "Atap", blob: new Blob(["jpg"]) }, PET);
    const server = new FakeServer();
    server.failUpload = true;

    const first = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(first).toMatchObject({ errors: 1, conflicts: 0 });
    expect(server.fotos).toHaveLength(0);
    expect((await db().foto.where("kejadianId").equals(id).toArray())[0].synced).toBeFalsy();

    server.failUpload = false;
    const retry = await runSync(new FakeRemote(server, PET), asSync(PET), first.cursor);
    expect(retry).toMatchObject({ errors: 0, conflicts: 0 });
    expect(server.fotos.map((f) => f.keterangan)).toEqual(["Atap"]);
    expect(await db().kejadian.get(id)).toMatchObject({ syncState: "tersinkron", syncError: null });
  });

  it("sends a photo of a removed component attached to the record only, so the server does not refuse it", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    const gone = building();
    const kept = building();
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({ ...k, komponen: [kept] }, PET);
    await addFoto({ kejadianId: id, komponenId: gone.id, keterangan: "Dulu bangunan A", blob: new Blob(["a"]) }, PET);
    await addFoto({ kejadianId: id, komponenId: kept.id, keterangan: "Bangunan B", blob: new Blob(["b"]) }, PET);
    const server = new FakeServer();

    const r = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(r).toMatchObject({ errors: 0, conflicts: 0 });
    const byNote = Object.fromEntries(server.fotos.map((f) => [f.keterangan, f.komponenId]));
    expect(byNote).toEqual({ "Dulu bangunan A": null, "Bangunan B": kept.id });
  });

  it("carries a record across devices: validator pulls, validates and closes; officer pulls the result", async () => {
    const server = new FakeServer();
    await useDevice("dev-a");
    const id = await submittedRecord();
    const curA = (await runSync(new FakeRemote(server, PET), asSync(PET), null)).cursor;

    // Validator's device
    await useDevice("dev-b");
    const pull = await runSync(new FakeRemote(server, VAL), asSync(VAL), null);
    expect(pull.pulled).toBe(1);
    let kb = (await db().kejadian.get(id)) as KejadianLocal;
    expect(kb.penilai).toBe("Petugas Uji");
    expect(kb.komponen[0].luasM2).toBe(100);
    const awal = kb.snapshot!.komponen[0].nilaiAwal!;
    await tetapkanNilaiFinal(id, kb.komponen[0].id, awal - 1_000_000, "Hasil verifikasi", VAL);
    await validasi(id, VAL);
    await tutup(id, VAL);
    const push = await runSync(new FakeRemote(server, VAL), asSync(VAL), pull.cursor);
    expect(push).toMatchObject({ pushed: 1, errors: 0, conflicts: 0 });
    expect(server.rows.get(id)?.row.status).toBe("ditutup");
    expect([...server.rows.get(id)!.komponen.values()][0]).toMatchObject({ nilai_final: awal - 1_000_000, validator: VAL.userId, validator_nama: "Validator Uji" });

    // Officer's device receives it
    await useDevice("dev-a");
    const got = await runSync(new FakeRemote(server, PET), asSync(PET), curA);
    expect(got.pulled).toBe(1);
    const ka = (await db().kejadian.get(id)) as KejadianLocal;
    expect(ka.status).toBe("ditutup");
    expect(ka.komponen[0]).toMatchObject({ nilaiFinal: awal - 1_000_000, validatorNama: "Validator Uji", alasanRevisi: "Hasil verifikasi" });
    expect(ka.syncState).toBe("tersinkron");
    kb = ka;
  });

  it("never overwrites a record changed on both sides: it is flagged and can be resolved", async () => {
    const server = new FakeServer();
    await useDevice("dev-a");
    const id = await submittedRecord();
    const c1 = (await runSync(new FakeRemote(server, PET), asSync(PET), null)).cursor;

    // Validator returns the record on the server (via their own device)
    await useDevice("dev-b");
    const pulled = await runSync(new FakeRemote(server, VAL), asSync(VAL), null);
    await kembalikan(id, "Mohon cek luas bangunan", VAL);
    await runSync(new FakeRemote(server, VAL), asSync(VAL), pulled.cursor);
    expect(server.rows.get(id)?.row.status).toBe("dikembalikan");

    // Meanwhile the officer's device changed the same record locally
    await useDevice("dev-a");
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({ ...k, alamat: "Alamat diubah di perangkat" }, PET);
    const r = await runSync(new FakeRemote(server, PET), asSync(PET), c1);
    expect(r.conflicts).toBeGreaterThanOrEqual(1);
    const flagged = (await db().kejadian.get(id)) as KejadianLocal;
    expect(flagged.syncState).toBe("konflik");
    expect(flagged.alamat).toBe("Alamat diubah di perangkat"); // local data untouched
    expect(server.rows.get(id)?.row.alamat).not.toBe("Alamat diubah di perangkat");

    await resolveConflict(id, "server", new FakeRemote(server, PET));
    const resolved = (await db().kejadian.get(id)) as KejadianLocal;
    expect(resolved).toMatchObject({ syncState: "tersinkron", status: "dikembalikan", catatanPengembalian: "Mohon cek luas bangunan" });
    expect(resolved.alamat).not.toBe("Alamat diubah di perangkat");
  });

  it("keeps the device version when chosen and sends it on the next run", async () => {
    const server = new FakeServer();
    await useDevice("dev-a");
    const id = await submittedRecord();
    await runSync(new FakeRemote(server, PET), asSync(PET), null);
    server.bump(id); // someone else touched it
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({ ...k, korbanLuka: 3 }, PET);
    expect(await pushRecord((await db().kejadian.get(id)) as KejadianLocal, new FakeRemote(server, PET), asSync(PET))).toBe("konflik");
    // The person must be told why, not just that a conflict exists.
    expect(((await db().kejadian.get(id)) as KejadianLocal).syncError).toContain("diubah orang lain di server");
    await resolveConflict(id, "perangkat", new FakeRemote(server, PET));
    expect(((await db().kejadian.get(id)) as KejadianLocal).syncState).toBe("menunggu");
    expect(await pushRecord((await db().kejadian.get(id)) as KejadianLocal, new FakeRemote(server, PET), asSync(PET))).toBe("ok");
  });

  it("isolates failures, records the reason, and retries next time", async () => {
    const server = new FakeServer();
    await useDevice("dev-a");
    const bad = await submittedRecord();
    const good = await submittedRecord();
    server.failFor.add(bad);
    const r1 = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(r1).toMatchObject({ pushed: 1, errors: 1 });
    const kb = (await db().kejadian.get(bad)) as KejadianLocal;
    expect(kb).toMatchObject({ syncState: "menunggu", syncError: "server sedang sibuk" });
    expect(server.rows.has(good)).toBe(true);

    server.failFor.clear();
    const r2 = await runSync(new FakeRemote(server, PET), asSync(PET), r1.cursor);
    expect(r2).toMatchObject({ pushed: 1, errors: 0 });
    expect(((await db().kejadian.get(bad)) as KejadianLocal).syncError).toBeNull();
  });

  it("does not let a stale pull reopen a closed record", async () => {
    const server = new FakeServer();
    await useDevice("dev-a");
    const id = await submittedRecord();
    await runSync(new FakeRemote(server, PET), asSync(PET), null);
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    await db().kejadian.put({ ...k, status: "ditutup", syncState: "tersinkron", remoteStamp: "old" });
    server.bump(id);
    const r = await runSync(new FakeRemote(server, PET), asSync(PET), null);
    expect(r.pulled).toBe(0);
    expect(((await db().kejadian.get(id)) as KejadianLocal).status).toBe("ditutup");
  });
});

describe("mappers: damage bands, value before, indirect note", () => {
  it("carries manual percentage, value before and the indirect-loss note to the rows and back", async () => {
    await useDevice("dev-a");
    const id = await createDraft(PET);
    const k0 = (await db().kejadian.get(id)) as KejadianLocal;
    await saveKejadian({
      ...k0, jam: "19:30", lat: -7.25, lng: 112.75, luasTerdampakM2: 100, penyebab: "listrik", catatanTidakLangsung: "Gangguan usaha dua minggu",
      komponen: [{ ...building(), tingkat: "ringan", persenManualBp: 2000, nilaiSebelumManual: 180_000_000 }],
    }, PET);
    await ajukan(id, REF, PET);
    const k = (await db().kejadian.get(id)) as KejadianLocal;

    const row = toKejadianRow(k);
    const comp = toKomponenRows(k)[0];
    expect(row.catatan_kerugian_tidak_langsung).toBe("Gangguan usaha dua minggu");
    expect(comp).toMatchObject({ nilai_sebelum_kejadian: 180_000_000, nilai_sebelum_manual: true, nilai_final: null });
    expect(comp.rincian.draft).toMatchObject({ tingkat: "ringan", persenManualBp: 2000, nilaiSebelumManual: 180_000_000 });

    const back = fromBundle({ row, komponen: [comp], stamp: "9", serverRevision: 0 }, null);
    expect(back.catatanTidakLangsung).toBe("Gangguan usaha dua minggu");
    expect(back.komponen[0]).toMatchObject({ tingkat: "ringan", persenManualBp: 2000, nilaiSebelumManual: 180_000_000 });
  });

  it("reports a computed value before as not manual, and sends no value before for an unassessed component", async () => {
    await useDevice("dev-a");
    const id = await submittedRecord();
    const k = (await db().kejadian.get(id)) as KejadianLocal;
    expect(toKomponenRows(k)[0]).toMatchObject({ nilai_sebelum_manual: false });
    expect(toKomponenRows(k)[0].nilai_sebelum_kejadian).toBeGreaterThan(0);
    const skipped = { ...k, komponen: [{ ...emptyComponent(crypto.randomUUID(), "lahan"), keputusan: "tidak_ditaksir" as const, alasanTidakDitaksir: "Tanpa nilai" }] };
    expect(toKomponenRows(skipped)[0]).toMatchObject({ nilai_sebelum_kejadian: null, nilai_sebelum_manual: false });
  });

  it("a record without the new fields (pulled from an older server row) still loads", () => {
    const base = fromBundle({ row: { ...toKejadianRow(emptyKejadianForTest()), catatan_kerugian_tidak_langsung: undefined as unknown as string }, komponen: [], stamp: "1", serverRevision: 0 }, null);
    expect(base.catatanTidakLangsung).toBe("");
  });
});

const emptyKejadianForTest = () => emptyKejadian();
