/**
 * Offline-first sync: push what changed on this device, then pull what changed on the server.
 * The server (RLS + triggers) decides what is allowed; this engine only asks, and records what the server refused.
 *
 * Rules:
 *  - Real drafts sync opportunistically; demo data stays on the device.
 *  - A record changed on both sides is never overwritten: it is marked "konflik" for a person to resolve.
 *  - Failures are kept (syncError) and retried on the next run.
 */
import type { Role } from "../calc/status";
import { db, type KejadianLocal } from "../db/local";
import { STATUS_LABEL } from "../labels";
import { fromBundle, statusPath, toKejadianRow, toKomponenRows, type RemoteBundle } from "./mappers";

export interface FotoUpload {
  id: string;
  kejadianId: string;
  komponenId: string | null;
  keterangan: string;
  blob: Blob;
}

export interface KomentarRow {
  id: string;
  kejadian_id: string;
  penulis: string | null;
  isi: string;
}

/** The server side, as seen by the engine. Implemented over Supabase; faked in tests. */
export interface RemoteStore {
  fetch(id: string): Promise<RemoteBundle | null>;
  syncDraft(b: RemoteBundle, expectedRevision: number, requestId: string): Promise<DraftSyncResult>;
  /** Inserts the incident as a draft together with its components. */
  createDraft(b: RemoteBundle): Promise<void>;
  /** Updates incident fields and upserts components (no status or final-value changes). */
  updateFields(b: RemoteBundle): Promise<void>;
  transition(id: string, to: KejadianLocal["status"], extra: { catatan_pengembalian: string | null }): Promise<void>;
  finalize(komponenId: string, v: { nilai_final: number; alasan_revisi: string | null }): Promise<void>;
  uploadFoto(f: FotoUpload): Promise<void>;
  addKomentar(rows: KomentarRow[]): Promise<void>;
  changedSince(cursor: string | null): Promise<{ items: RemoteBundle[]; cursor: string | null }>;
  /**
   * The component ids the server holds for each incident this account can see (an incident with none is absent).
   * Deleting a component changes no `updated_at`, so `changedSince` cannot report it; this lets a device notice.
   */
  komponenIds?(): Promise<Map<string, string[]>>;
}

export interface SyncActor {
  userId: string;
  role: Role;
}

export interface SyncResult {
  pushed: number;
  pulled: number;
  conflicts: number;
  errors: number;
  cursor: string | null;
}

export interface DraftSyncResult {
  serverRevision: number;
  stamp: string;
}

export class DraftConflictError extends Error {
  constructor() {
    super("draft_revision_conflict");
    this.name = "DraftConflictError";
  }
}

/** Plain-language reasons, shown to the person who has to resolve the conflict. */
export const CONFLICT_REASON = {
  serverChanged: "Record ini diubah orang lain di server setelah terakhir diperbarui di perangkat ini, sementara perangkat ini juga punya perubahan yang belum terkirim.",
  bothChanged: "Record ini berubah di server dan juga di perangkat ini.",
  draftRevision: "Draf ini sudah diperbarui dari perangkat atau sesi lain, jadi revisinya tidak lagi sama dengan yang ada di perangkat ini.",
  statusPath: (server: string, local: string) =>
    `Status di server (${STATUS_LABEL[server] ?? server}) tidak dapat disusul dari status di perangkat ini (${STATUS_LABEL[local] ?? local}). Kemungkinan record sudah diproses orang lain.`,
} as const;

const isReviewer = (r: Role) => r === "validator" || r === "admin" || r === "system_admin";
const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

async function mark(id: string, patch: Partial<KejadianLocal>) {
  // Sync bookkeeping only: written directly so it does not appear as a user edit in the audit trail.
  await db().kejadian.update(id, patch);
}

async function settleSync(id: string, localRevision: number, result: DraftSyncResult): Promise<void> {
  const d = db();
  await d.transaction("rw", d.kejadian, async () => {
    const current = await d.kejadian.get(id);
    if (!current) return;
    const unchanged = (current.localRevision ?? 0) === localRevision && current.syncState !== "konflik";
    await d.kejadian.update(id, {
      ...(current.localRevision === undefined ? { localRevision } : {}),
      serverRevision: result.serverRevision,
      remoteStamp: result.stamp,
      ...(unchanged ? { syncState: "tersinkron" as const, syncedAt: new Date().toISOString(), syncError: null } : {}),
    });
  });
}

/** Shared eligibility filter so the status badge and the sync runner always agree on which records can be pushed. */
export function isSyncEligible(k: KejadianLocal, userId?: string | null): boolean {
  return !k.isDummy && isUuid(k.id) && (k.status !== "draft" || (!!userId && k.dibuatOleh === userId));
}

/** Local drafts are eligible only for their owner; demo data is never uploaded. */
export async function pendingRecords(userId?: string | null): Promise<KejadianLocal[]> {
  const d = db();
  const changed = await d.kejadian.filter((k) => k.syncState === "menunggu" && isSyncEligible(k, userId)).toArray();
  // A photo added to an already-synced draft changes nothing on the record itself, but it still has to be sent.
  const editable = await d.kejadian
    .filter((k) => k.syncState === "tersinkron" && (k.status === "draft" || k.status === "dikembalikan") && isSyncEligible(k, userId))
    .toArray();
  const withNewPhotos: KejadianLocal[] = [];
  for (const k of editable) {
    if ((await d.foto.where("kejadianId").equals(k.id).filter((f) => !f.synced).count()) > 0) withNewPhotos.push(k);
  }
  return [...changed, ...withNewPhotos];
}

/** Uploads this record's unsent photos. Storage first, then the row; safe to repeat. */
async function uploadPendingFotos(k: KejadianLocal, remote: RemoteStore): Promise<void> {
  const fotos = await db().foto.where("kejadianId").equals(k.id).filter((f) => !f.synced).toArray();
  const komponenIds = new Set(k.komponen.map((c) => c.id));
  for (const f of fotos) {
    // A photo tied to a component that was later removed would be refused by the foreign key on every attempt.
    // Keep the photo, attached to the record only.
    const komponenId = f.komponenId && komponenIds.has(f.komponenId) ? f.komponenId : null;
    await remote.uploadFoto({ id: f.id, kejadianId: f.kejadianId, komponenId, keterangan: f.keterangan, blob: f.blob });
    await db().foto.update(f.id, { synced: true });
  }
}

export async function pushDraft(k: KejadianLocal, remote: RemoteStore, actor: SyncActor): Promise<void> {
  if (k.status !== "draft" || !k.dibuatOleh || k.dibuatOleh !== actor.userId) {
    throw new Error("draft_sync_owner_or_status_invalid");
  }
  const requestId = k.syncRequestId ?? crypto.randomUUID();
  if (!k.syncRequestId) await mark(k.id, { syncRequestId: requestId });
  const bundle: RemoteBundle = {
    row: { ...toKejadianRow(k), status: "draft" },
    komponen: toKomponenRows(k),
    stamp: k.remoteStamp ?? "",
    serverRevision: k.serverRevision ?? 0,
  };
  const result = await remote.syncDraft(bundle, k.serverRevision ?? 0, requestId);
  const current = await remote.fetch(k.id);
  if (!current || current.serverRevision !== result.serverRevision) throw new DraftConflictError();
  // Settle first: the draft is on the server now, so this device must not treat the server's copy as a competing change.
  await settleSync(k.id, k.localRevision ?? 0, { serverRevision: result.serverRevision, stamp: current.stamp });
  // The draft is still editable on the server, so its photos can go up now. A failure leaves them marked unsent;
  // pendingRecords() picks the record up again on the next run.
  await uploadPendingFotos(k, remote);
}

export async function pushRecord(k: KejadianLocal, remote: RemoteStore, actor: SyncActor): Promise<"ok" | "konflik"> {
  const localRevision = k.localRevision ?? 0;
  const existing = await remote.fetch(k.id);
  let current: KejadianLocal["status"];

  if (!existing) {
    await remote.createDraft({
      row: { ...toKejadianRow(k), status: "draft" },
      komponen: toKomponenRows(k),
      stamp: "",
      serverRevision: 0,
    });
    current = "draft";
  } else {
    // Changed on the server since this device last saw it: do not overwrite.
    if (existing.stamp !== k.remoteStamp) {
      await mark(k.id, { syncError: CONFLICT_REASON.serverChanged });
      return "konflik";
    }
    current = existing.row.status;
    if (current === "draft" || current === "dikembalikan") {
      await remote.updateFields({
        row: { ...toKejadianRow(k), status: current },
        komponen: toKomponenRows(k),
        stamp: existing.stamp,
        serverRevision: existing.serverRevision,
      });
    }
  }

  // Photos must be uploaded while the incident is still editable on the server (draft or returned).
  if (current === "draft" || current === "dikembalikan") await uploadPendingFotos(k, remote);

  const path = statusPath(current, k.status);
  if (path === null) {
    await mark(k.id, { syncError: CONFLICT_REASON.statusPath(current, k.status) });
    return "konflik";
  }

  const applyFinals = async () => {
    if (!isReviewer(actor.role)) return;
    const remoteFinal = new Map((existing?.komponen ?? []).map((c) => [c.id, c.nilai_final]));
    for (const c of k.komponen) {
      if (c.keputusan !== "ditaksir" || c.nilaiFinal === null) continue;
      if (remoteFinal.get(c.id) === c.nilaiFinal) continue;
      await remote.finalize(c.id, { nilai_final: c.nilaiFinal, alasan_revisi: c.alasanRevisi.trim() || null });
      remoteFinal.set(c.id, c.nilaiFinal);
    }
  };

  for (const to of path) {
    if (to === "divalidasi") await applyFinals();
    await remote.transition(k.id, to, { catatan_pengembalian: to === "dikembalikan" ? k.catatanPengembalian : null });
    current = to;
  }
  if (current === "diajukan" || current === "divalidasi") await applyFinals();

  const mine = await db().komentar.where("kejadianId").equals(k.id).filter((c) => !c.synced && c.penulisId === actor.userId).toArray();
  if (mine.length > 0) {
    await remote.addKomentar(mine.map((c) => ({ id: c.id, kejadian_id: k.id, penulis: c.penulisId, isi: c.isi })));
    for (const c of mine) await db().komentar.update(c.id, { synced: true });
  }

  const after = await remote.fetch(k.id);
  if (!after) throw new Error("Record tidak ditemukan setelah sinkronisasi.");
  await settleSync(k.id, localRevision, { serverRevision: after.serverRevision, stamp: after.stamp });
  return "ok";
}

/** Applies server changes to the device without touching records that were changed here. */
export async function pullChanges(remote: RemoteStore, cursor: string | null): Promise<{ pulled: number; conflicts: number; cursor: string | null }> {
  const { items, cursor: next } = await remote.changedSince(cursor);
  let pulled = 0;
  let conflicts = 0;
  for (const b of items) {
    const local = await db().kejadian.get(b.row.id);
    if (local && local.remoteStamp === b.stamp) continue; // nothing new
    if (local?.syncState === "konflik") continue; // waiting for a person to choose; never overwrite
    if (local && local.syncState === "menunggu") {
      await mark(local.id, { syncState: "konflik", syncError: CONFLICT_REASON.bothChanged });
      conflicts += 1;
      continue;
    }
    if (local?.status === "ditutup" && b.row.status !== "ditutup") continue; // a closed record never reopens from a stale pull
    await db().kejadian.put(fromBundle(b, local ?? null));
    pulled += 1;
  }
  pulled += await reconcileKomponen(remote);
  return { pulled, conflicts, cursor: next };
}

/**
 * Re-reads any synced record whose components differ from the server's. A component deleted on the server leaves
 * every `updated_at` untouched, so without this a device keeps the old component and counts its value forever.
 * A wrong mismatch only costs one re-read; nothing is removed on the strength of the list alone.
 */
async function reconcileKomponen(remote: RemoteStore): Promise<number> {
  if (!remote.komponenIds) return 0;
  const onServer = await remote.komponenIds();
  const candidates = await db().kejadian.filter((k) => k.syncState === "tersinkron" && !k.isDummy && isUuid(k.id)).toArray();
  let fixed = 0;
  for (const local of candidates) {
    const want = [...(onServer.get(local.id) ?? [])].sort().join(",");
    const have = local.komponen.map((c) => c.id).sort().join(",");
    if (want === have) continue;
    const b = await remote.fetch(local.id);
    if (!b) continue;
    const current = await db().kejadian.get(local.id);
    if (!current || current.syncState !== "tersinkron") continue; // edited meanwhile: leave it to the normal sync
    if (current.status === "ditutup" && b.row.status !== "ditutup") continue;
    await db().kejadian.put(fromBundle(b, current));
    fixed += 1;
  }
  return fixed;
}

/** One full sync pass. Safe to call repeatedly; each record failure is isolated and retried next time. */
export async function runSync(remote: RemoteStore, actor: SyncActor, cursor: string | null): Promise<SyncResult> {
  let pushed = 0;
  let conflicts = 0;
  let errors = 0;
  for (const k of await pendingRecords(actor.userId)) {
    if (k.status === "draft") {
      try {
        await pushDraft(k, remote, actor);
        pushed += 1;
      } catch (e) {
        if (e instanceof DraftConflictError || (e instanceof Error && e.message.includes("draft_revision_conflict"))) {
          conflicts += 1;
          await mark(k.id, { syncState: "konflik", syncError: CONFLICT_REASON.draftRevision });
        } else {
          errors += 1;
          await mark(k.id, { syncError: e instanceof Error ? e.message : "Pengiriman belum berhasil." });
        }
      }
      continue;
    }
    try {
      const r = await pushRecord(k, remote, actor);
      if (r === "ok") pushed += 1;
      else {
        conflicts += 1;
        // pushRecord already stored the specific reason; only flip the state here.
        await mark(k.id, { syncState: "konflik" });
      }
    } catch (e) {
      errors += 1;
      await mark(k.id, { syncError: e instanceof Error ? e.message : "Pengiriman belum berhasil." });
    }
  }
  const pull = await pullChanges(remote, cursor);
  return { pushed, pulled: pull.pulled, conflicts: conflicts + pull.conflicts, errors, cursor: pull.cursor };
}

/** Resolves a conflict: take the server's version, or keep this device's and send it on the next run. */
export async function resolveConflict(id: string, choice: "server" | "perangkat", remote: RemoteStore): Promise<void> {
  const rb = await remote.fetch(id);
  const local = await db().kejadian.get(id);
  if (!rb || !local) return;
  if (choice === "server") {
    await db().kejadian.put(fromBundle(rb, local));
  } else {
    await mark(id, { remoteStamp: rb.stamp, syncState: "menunggu", syncError: null });
  }
}
