/**
 * Local (offline-first) storage in IndexedDB via Dexie. Browser only (tests use fake-indexeddb).
 * Phase 4 adds a sync queue that pushes these records to Supabase; the shapes map 1:1 to the SQL columns.
 */
import Dexie, { type EntityTable } from "dexie";
import type { ComponentDraft } from "../calc/assess";
import type { ReferenceData, StatusReferensi } from "../calc/reference";
import { diffKejadian, mergeDiff, type FieldDiff, type Json } from "../audit";
import type { KejadianStep } from "../schemas/kejadian";

export type StatusLokal = "draft" | "diajukan" | "divalidasi" | "dikembalikan" | "ditutup";

export interface SnapshotKomponen {
  id: string;
  kategori: string;
  keputusan: "ditaksir" | "tidak_ditaksir";
  basis: string | null;
  statusVerifikasi: "keterangan_pemilik" | "terverifikasi";
  nilaiAwal: number | null;
  nilaiMin: number | null;
  nilaiMax: number | null;
  /** Value before the incident (computed or manual) at submission. Null for unassessed components or older records. */
  nilaiSebelum?: number | null;
  nilaiSebelumManual?: boolean;
  rincian: { label: string; rumus: string; nilai: { min: number; tengah: number; max: number } }[];
  alasanTidakDitaksir: string | null;
}

export interface KejadianLocal extends KejadianStep {
  id: string;
  status: StatusLokal;
  /** Validator's comment when a record is returned to the officer. */
  catatanPengembalian: string | null;
  /** Quick-estimate mode: values must be reviewed by a validator before they become final. */
  taksirCepat: boolean;
  komponen: ComponentDraft[];
  nilaiAsetDiselamatkan: number | null;
  pendataanBerlanjut: boolean;
  tindakLanjutTanggal: string | null;
  isDummy: boolean;
  /** Assessor: name shown in reports and the account that created the record. */
  penilai: string;
  penilaiId: string | null;
  dibuatOleh: string | null;
  refVersiId: string | null;
  /** Frozen result at submission time, with the reference version used. */
  snapshot: { dibuatPada: string; refVersiId: string; refLabel: string; komponen: SnapshotKomponen[] } | null;
  ditutupPada: string | null;
  /** Sync bookkeeping, owned by the sync engine. "menunggu" = changed on this device since the last sync. */
  syncState: "lokal" | "menunggu" | "tersinkron" | "konflik";
  /** Server version stamp seen at the last successful sync. */
  remoteStamp: string | null;
  /** Local edit counter captured by each in-flight sync request. */
  localRevision: number;
  /** Server-side draft revision used for optimistic concurrency. */
  serverRevision: number;
  /** Stable idempotency key for retries of the current local revision. */
  syncRequestId: string | null;
  syncedAt: string | null;
  syncError: string | null;
  step: number;
  createdAt: string;
  updatedAt: string;
}

export interface FotoLocal {
  id: string;
  kejadianId: string;
  komponenId: string | null;
  keterangan: string;
  blob: Blob;
  createdAt: string;
  /** True once uploaded to storage. */
  synced?: boolean;
}

export interface AuditLocal {
  id: string;
  tabel: string;
  recordId: string;
  aksi: "INSERT" | "UPDATE" | "DELETE";
  userId: string | null;
  userNama: string;
  waktu: string;
  nilaiLama: Record<string, Json> | null;
  nilaiBaru: Record<string, Json> | null;
  refVersiId: string | null;
}

export interface KomentarLocal {
  id: string;
  kejadianId: string;
  penulisId: string | null;
  penulisNama: string;
  isi: string;
  waktu: string;
  synced?: boolean;
}

export interface RefVersiLocal {
  id: string;
  label: string;
  sumber: string;
  catatan: string;
  status: StatusReferensi;
  aktif: boolean;
  /** Once activated a version can no longer be edited; changes go into a new version. */
  terkunci: boolean;
  dibuatPada: string;
  dibuatOleh: string | null;
  data: ReferenceData;
}

/** Who is performing a change. Recorded in the audit trail. */
export interface Actor {
  userId: string | null;
  nama: string;
}

const REDACTED = "[disamarkan]";
const REDACT_KEYS = new Set([
  "alamat", "lat", "lng", "catatan_kerugian_tidak_langsung", "catatantidaklangsung",
  "catatan_pengembalian", "catatanpengembalian", "kolom_tidak_diisi", "kolomtidakdiisi",
  "keterangan", "deskripsi", "isi", "alasan_tidak_ditaksir", "alasantidakditaksir",
  "alasan_revisi", "alasanrevisi", "sumber_pembanding", "sumberpembanding",
]);

function redactAuditJson(value: Json | null): Json | null {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => redactAuditJson(item) as Json);
  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    const leaf = key.slice(key.lastIndexOf(".") + 1).replace(/^[^\]]+\]/, "").toLowerCase();
    return [key, REDACT_KEYS.has(leaf) ? REDACTED : redactAuditJson(item)];
  })) as Json;
}

/** Redacts personal and free-text values recursively while retaining changed field names. */
export function redactAuditValue(value: Record<string, Json> | null): Record<string, Json> | null {
  return redactAuditJson(value) as Record<string, Json> | null;
}

/**
 * Fills fields that records saved by earlier versions of the app do not have, so newer code can rely on them.
 * Applied whenever a record is read from IndexedDB.
 */
export function normalizeKejadian(k: KejadianLocal): KejadianLocal {
  return {
    ...k,
    catatanPengembalian: k.catatanPengembalian ?? null,
    penilaiId: k.penilaiId ?? null,
    dibuatOleh: k.dibuatOleh ?? null,
    ditutupPada: k.ditutupPada ?? null,
    syncState: k.syncState ?? "lokal",
    remoteStamp: k.remoteStamp ?? null,
    localRevision: k.localRevision ?? 0,
    serverRevision: k.serverRevision ?? 0,
    syncRequestId: k.syncRequestId ?? null,
    syncedAt: k.syncedAt ?? null,
    syncError: k.syncError ?? null,
    catatanTidakLangsung: k.catatanTidakLangsung ?? "",
    kelurahan: k.kelurahan ?? "",
    komponen: (k.komponen ?? []).map((c) => ({
      ...c,
      persenManualBp: c.persenManualBp ?? null,
      nilaiSebelumManual: c.nilaiSebelumManual ?? null,
      items: (c.items ?? []).map((it) => ({ ...it, persenManualBp: it.persenManualBp ?? null })),
      nilaiFinal: c.nilaiFinal ?? null,
      alasanRevisi: c.alasanRevisi ?? "",
      validatorId: c.validatorId ?? null,
      validatorNama: c.validatorNama ?? null,
      tanggalValidasi: c.tanggalValidasi ?? null,
    })),
  };
}

class AshledgerDb extends Dexie {
  kejadian!: EntityTable<KejadianLocal, "id">;
  foto!: EntityTable<FotoLocal, "id">;
  audit!: EntityTable<AuditLocal, "id">;
  komentar!: EntityTable<KomentarLocal, "id">;
  refVersi!: EntityTable<RefVersiLocal, "id">;

  constructor() {
    super(dbName);
    this.version(1).stores({
      kejadian: "id, status, tanggal, updatedAt",
      foto: "id, kejadianId, komponenId",
    });
    this.version(2).stores({
      kejadian: "id, status, tanggal, updatedAt",
      foto: "id, kejadianId, komponenId",
      audit: "id, recordId, tabel, waktu",
      komentar: "id, kejadianId",
      refVersi: "id, aktif",
    });
    this.version(3).stores({
      kejadian: "id, status, tanggal, updatedAt",
      foto: "id, kejadianId, komponenId",
      audit: "id, recordId, tabel, waktu",
      komentar: "id, kejadianId",
      refVersi: "id, aktif",
    }).upgrade(async (tx) => {
      const table = tx.table("audit");
      const entries = await table.toArray() as AuditLocal[];
      await Promise.all(entries.map((entry) => table.update(entry.id, {
        nilaiLama: redactAuditValue(entry.nilaiLama),
        nilaiBaru: redactAuditValue(entry.nilaiBaru),
      })));
    });
    this.kejadian.hook("reading", (obj) => (obj ? normalizeKejadian(obj) : obj));
  }
}

let dbName = "ashledger";
let instance: AshledgerDb | null = null;
export function db(): AshledgerDb {
  if (typeof indexedDB === "undefined") throw new Error("IndexedDB is only available in the browser");
  return (instance ??= new AshledgerDb());
}

/** Test helper: drop the cached connection so a fresh database can be opened. */
export function resetDbForTests(name = "ashledger"): void {
  instance?.close();
  instance = null;
  dbName = name;
}

export const newId = () => crypto.randomUUID();
let lastTs = 0;
/** Strictly increasing timestamps so audit entries made in the same millisecond keep their order. */
const now = () => {
  lastTs = Math.max(Date.now(), lastTs + 1);
  return new Date(lastTs).toISOString();
};
const today = () => new Date().toISOString().slice(0, 10);

export class WorkflowError extends Error {
  constructor(public code: string, message?: string) {
    super(message ?? code);
    this.name = "WorkflowError";
  }
}

export function emptyKejadian(actor?: Actor): KejadianLocal {
  const t = now();
  return {
    id: newId(), status: "draft", catatanPengembalian: null, taksirCepat: false, komponen: [],
    tanggal: today(), jam: null, lat: null, lng: null, alamat: "", kecamatan: "", kelurahan: "",
    jenisObjek: "bangunan_perumahan", penyebab: null, luasTerdampakM2: null,
    korbanLuka: 0, korbanMeninggal: 0, kolomTidakDiisi: {}, catatanTidakLangsung: "",
    nilaiAsetDiselamatkan: null, pendataanBerlanjut: false, tindakLanjutTanggal: null,
    isDummy: false, penilai: actor?.nama ?? "", penilaiId: actor?.userId ?? null, dibuatOleh: actor?.userId ?? null,
    refVersiId: null, snapshot: null, ditutupPada: null,
    syncState: "lokal", remoteStamp: null, localRevision: 0, serverRevision: 0, syncRequestId: null,
    syncedAt: null, syncError: null, step: 0, createdAt: t, updatedAt: t,
  };
}

/** Only drafts and returned records may be edited by the officer. */
export const dapatDiubah = (s: StatusLokal) => s === "draft" || s === "dikembalikan";

// ------------------------------------------------------------------ audit trail

const COALESCE_MS = 60_000;
const AUDIT_IGNORE = ["updatedAt", "step", "createdAt", "syncState", "remoteStamp", "localRevision", "serverRevision", "syncRequestId", "syncedAt", "syncError"];

export async function writeAudit(e: Omit<AuditLocal, "id" | "waktu"> & { waktu?: string }): Promise<void> {
  await db().audit.add({
    ...e,
    nilaiLama: redactAuditValue(e.nilaiLama),
    nilaiBaru: redactAuditValue(e.nilaiBaru),
    id: newId(),
    waktu: e.waktu ?? now(),
  });
}

/**
 * Saves an incident and records the change in the audit trail (who, when, old and new values, reference version).
 * Rapid successive edits by the same person are merged into one entry so autosave does not flood the trail.
 * A closed record can never be changed.
 */
export async function saveKejadian(
  k: KejadianLocal,
  actor: Actor,
  opts: { refId?: string | null; transition?: boolean } = {},
): Promise<void> {
  const activeRefId = opts.refId ?? null;
  const d = db();
  await d.transaction("rw", d.kejadian, d.audit, d.refVersi, async () => {
    const existing = await d.kejadian.get(k.id);
    if (existing?.status === "ditutup") throw new WorkflowError("record_sudah_ditutup", "Record sudah ditutup dan tidak dapat diubah.");
    if (existing && existing.status !== "draft" && k.status === "draft") {
      throw new WorkflowError("transisi_ke_draft_tidak_valid", "Record tidak dapat dikembalikan ke status draf.");
    }
    // Status only moves through the workflow functions, which check roles and required data.
    if (existing && existing.status !== k.status && !opts.transition) {
      throw new WorkflowError("gunakan_alur", "Status hanya dapat diubah melalui alur validasi.");
    }
    // Sync fields belong to the engine: keep what is stored, and mark the record as changed on this device.
    const next: KejadianLocal = {
      ...k,
      updatedAt: now(),
      localRevision: (existing?.localRevision ?? k.localRevision ?? 0) + 1,
      syncRequestId: newId(),
      syncState: existing?.syncState === "konflik" || k.syncState === "konflik" ? "konflik" : "menunggu",
      remoteStamp: existing?.remoteStamp ?? k.remoteStamp ?? null,
      // The editor holds a copy from when it opened; a sync may have moved the server revision since. Keep the stored one,
      // otherwise the next push expects an old revision and the server reports a conflict the officer never caused.
      serverRevision: existing?.serverRevision ?? k.serverRevision ?? 0,
      syncedAt: existing?.syncedAt ?? k.syncedAt ?? null,
      syncError: existing?.syncError ?? k.syncError ?? null,
    };
    await d.kejadian.put(next);

    if (next.status === "draft") return;

    const diff = diffKejadian((existing ?? null) as never, next as never, AUDIT_IGNORE);
    if (!diff) return;
    const refVersiId = next.refVersiId ?? activeRefId ?? (await d.refVersi.filter((v) => v.aktif).first())?.id ?? null;
    const statusChanged = "status" in diff.baru;
    const last = existing
      ? (await d.audit.where("recordId").equals(k.id).sortBy("waktu")).filter((a) => a.tabel === "kejadian").at(-1)
      : undefined;
    const recent = last && last.aksi === "UPDATE" && last.userId === actor.userId
      && !statusChanged && !(last.nilaiBaru && "status" in last.nilaiBaru)
      && Date.now() - Date.parse(last.waktu) < COALESCE_MS;
    if (recent && last) {
      const merged: FieldDiff | null = mergeDiff({ lama: last.nilaiLama ?? {}, baru: last.nilaiBaru ?? {} }, diff);
      if (merged) await d.audit.update(last.id, {
        nilaiLama: redactAuditValue(merged.lama), nilaiBaru: redactAuditValue(merged.baru), waktu: now(),
      });
      else await d.audit.delete(last.id);
      return;
    }
    await d.audit.add({
      id: newId(), tabel: "kejadian", recordId: k.id, aksi: existing ? "UPDATE" : "INSERT",
      userId: actor.userId, userNama: actor.nama, waktu: now(),
      nilaiLama: redactAuditValue(diff.lama), nilaiBaru: redactAuditValue(diff.baru), refVersiId,
    });
  });
}

export async function createDraft(actor: Actor, activeRefId: string | null = null): Promise<string> {
  const k = emptyKejadian(actor);
  await saveKejadian(k, actor, { refId: activeRefId });
  return k.id;
}

export async function deleteDraft(id: string): Promise<void> {
  const d = db();
  await d.transaction("rw", d.kejadian, d.foto, d.audit, async () => {
    const k = await d.kejadian.get(id);
    if (!k || k.status !== "draft") throw new WorkflowError("hanya_draf", "Hanya draf yang dapat dihapus.");
    await d.foto.where("kejadianId").equals(id).delete();
    await d.kejadian.delete(id);
  });
}

export async function addFoto(f: Omit<FotoLocal, "id" | "createdAt">, actor: Actor): Promise<void> {
  const d = db();
  const k = await d.kejadian.get(f.kejadianId);
  if (k?.status === "ditutup") throw new WorkflowError("record_sudah_ditutup");
  const id = newId();
  await d.foto.add({ ...f, id, createdAt: now() });
  if (k?.status === "draft") return;
  await writeAudit({
    tabel: "foto_bukti", recordId: id, aksi: "INSERT", userId: actor.userId, userNama: actor.nama,
    nilaiLama: null, nilaiBaru: { kejadianId: f.kejadianId, keterangan: f.keterangan, komponenId: f.komponenId }, refVersiId: k?.refVersiId ?? null,
  });
}

export async function removeFoto(id: string, actor: Actor): Promise<void> {
  const d = db();
  const f = await d.foto.get(id);
  if (!f) return;
  const k = await d.kejadian.get(f.kejadianId);
  if (k?.status === "ditutup") throw new WorkflowError("record_sudah_ditutup");
  await d.foto.delete(id);
  if (k?.status === "draft") return;
  await writeAudit({
    tabel: "foto_bukti", recordId: id, aksi: "DELETE", userId: actor.userId, userNama: actor.nama,
    nilaiLama: { kejadianId: f.kejadianId, keterangan: f.keterangan }, nilaiBaru: null, refVersiId: k?.refVersiId ?? null,
  });
}
