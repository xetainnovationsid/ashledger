import { buildDemoIncidents } from "../demo-seed";
import { db, writeAudit, WorkflowError, type Actor } from "./local";
import { getActiveVersion } from "./reference-store";

const now = () => new Date().toISOString();

/** Loads the ten dummy incidents (idempotent: fixed ids). Admin only; every record is flagged as dummy data. */
export async function loadDemoData(actor: Actor & { role: string }): Promise<number> {
  if (actor.role !== "admin" && actor.role !== "system_admin") throw new WorkflowError("peran_tidak_diizinkan", "Hanya admin yang dapat memuat data contoh.");
  const active = await getActiveVersion();
  if (!active) throw new WorkflowError("referensi_tidak_ada", "Data referensi belum tersedia.");
  const items = buildDemoIncidents(active.data, now());
  const existing = new Set((await db().kejadian.bulkGet(items.map((i) => i.id))).filter(Boolean).map((k) => k!.id));
  const fresh = items.filter((i) => !existing.has(i.id));
  await db().kejadian.bulkPut(fresh);
  for (const k of fresh) {
    await writeAudit({
      tabel: "kejadian", recordId: k.id, aksi: "INSERT", userId: actor.userId, userNama: actor.nama,
      nilaiLama: null, nilaiBaru: { dataContoh: true, status: k.status, jenisObjek: k.jenisObjek }, refVersiId: active.id,
    });
  }
  return fresh.length;
}

/** Removes every incident flagged as dummy, with its photos and comments. */
export async function removeDemoData(actor: Actor & { role: string }): Promise<number> {
  if (actor.role !== "admin" && actor.role !== "system_admin") throw new WorkflowError("peran_tidak_diizinkan", "Hanya admin yang dapat menghapus data contoh.");
  const d = db();
  const dummies = await d.kejadian.filter((k) => k.isDummy).toArray();
  for (const k of dummies) {
    await d.foto.where("kejadianId").equals(k.id).delete();
    await d.komentar.where("kejadianId").equals(k.id).delete();
    await d.kejadian.delete(k.id);
    await writeAudit({
      tabel: "kejadian", recordId: k.id, aksi: "DELETE", userId: actor.userId, userNama: actor.nama,
      nilaiLama: { dataContoh: true, status: k.status }, nilaiBaru: null, refVersiId: k.refVersiId,
    });
  }
  return dummies.length;
}
