/**
 * Versioned reference data (unit prices, depreciation, damage ranges, assessment rules), stored locally.
 * Only admins edit it. A version is editable until it is activated; after that it is locked and changes go into a
 * new version, so every valuation can name the exact version it used.
 */
import { diffFields } from "../audit";
import { validateReference, type ReferenceData } from "../calc/reference";
import { DPKP_BANGUNAN_REFERENCE, PLACEHOLDER_REFERENCE, PLACEHOLDER_REFERENCE_V0 } from "../ref/placeholder";
import { db, newId, writeAudit, WorkflowError, type Actor, type RefVersiLocal } from "./local";

const now = () => new Date().toISOString();

function placeholderRow(data: ReferenceData, catatan: string, aktif: boolean): RefVersiLocal {
  return {
    id: data.versi.id, label: data.versi.label, sumber: data.versi.sumber, catatan, status: data.versi.status,
    aktif, terkunci: true, dibuatPada: now(), dibuatOleh: null, data: structuredClone(data),
  };
}

/**
 * Inserts the placeholder versions on first use. Idempotent.
 *  - First version: four damage levels (kept so older records still resolve it).
 *  - Second version: percentage damage bands. It becomes the active version unless an admin already activated one.
 *  - Third version: the building scope confirmed by DPKP (building rows validated; vehicles and non-building out of
 *    scope). It replaces either placeholder as the active version, but never a version an admin activated.
 */
export async function ensureReferenceSeeded(): Promise<void> {
  const d = db();
  await d.transaction("rw", d.refVersi, async () => {
    if ((await d.refVersi.count()) === 0) {
      await d.refVersi.add(placeholderRow(PLACEHOLDER_REFERENCE_V0, "Nilai contoh pertama (empat tingkat kerusakan). Digantikan versi pita kerusakan.", true));
    }
    if (!(await d.refVersi.get(PLACEHOLDER_REFERENCE.versi.id))) {
      const active = await d.refVersi.filter((v) => v.aktif).first();
      const takeOver = !active || active.id === PLACEHOLDER_REFERENCE_V0.versi.id;
      if (takeOver && active) await d.refVersi.update(active.id, { aktif: false });
      await d.refVersi.add(placeholderRow(
        PLACEHOLDER_REFERENCE,
        "Pita persentase kerusakan; nilai contoh untuk uji coba. Ganti dengan data yang divalidasi DPKP.",
        takeOver,
      ));
    }
    if (await d.refVersi.get(DPKP_BANGUNAN_REFERENCE.versi.id)) return;
    const current = await d.refVersi.filter((v) => v.aktif).first();
    const replaces = !current || current.id === PLACEHOLDER_REFERENCE_V0.versi.id || current.id === PLACEHOLDER_REFERENCE.versi.id;
    if (replaces && current) await d.refVersi.update(current.id, { aktif: false });
    await d.refVersi.add(placeholderRow(
      DPKP_BANGUNAN_REFERENCE,
      "Lingkup bangunan sesuai konfirmasi DPKP. Kendaraan dan non-bangunan belum masuk lingkup dan tidak wajib ditaksir.",
      replaces,
    ));
  });
}

export async function getActiveVersion(): Promise<RefVersiLocal | undefined> {
  await ensureReferenceSeeded();
  return db().refVersi.filter((v) => v.aktif).first();
}

function requireAdmin(actorRole: string) {
  if (actorRole !== "admin" && actorRole !== "system_admin") throw new WorkflowError("peran_tidak_diizinkan", "Hanya admin yang dapat mengubah data referensi.");
}

/** Copies a version into a new editable one. */
export async function createVersionFrom(sourceId: string, label: string, actor: Actor & { role: string }): Promise<string> {
  requireAdmin(actor.role);
  const d = db();
  const src = await d.refVersi.get(sourceId);
  if (!src) throw new WorkflowError("versi_tidak_ditemukan");
  const trimmed = label.trim();
  if (trimmed === "") throw new WorkflowError("label_wajib", "Label versi wajib diisi.");
  if ((await d.refVersi.filter((v) => v.label === trimmed).count()) > 0) throw new WorkflowError("label_sudah_ada", "Label versi sudah dipakai.");
  const id = newId();
  const data = structuredClone(src.data);
  data.versi = { id, label: trimmed, status: "perlu_divalidasi", sumber: src.sumber };
  const row: RefVersiLocal = {
    id, label: trimmed, sumber: src.sumber, catatan: `Salinan dari “${src.label}”.`, status: "perlu_divalidasi",
    aktif: false, terkunci: false, dibuatPada: now(), dibuatOleh: actor.userId, data,
  };
  await d.refVersi.add(row);
  await writeAudit({
    tabel: "ref_versi", recordId: id, aksi: "INSERT", userId: actor.userId, userNama: actor.nama,
    nilaiLama: null, nilaiBaru: { label: trimmed, salinanDari: src.label }, refVersiId: id,
  });
  return id;
}

/** Saves edits to an unlocked version and records old/new values. */
export async function saveVersion(
  id: string,
  patch: { label: string; sumber: string; catatan: string; status: RefVersiLocal["status"]; data: ReferenceData },
  actor: Actor & { role: string },
): Promise<void> {
  requireAdmin(actor.role);
  const d = db();
  await d.transaction("rw", d.refVersi, d.audit, async () => {
    const cur = await d.refVersi.get(id);
    if (!cur) throw new WorkflowError("versi_tidak_ditemukan");
    if (cur.terkunci) throw new WorkflowError("versi_terkunci", "Versi ini sudah diaktifkan dan terkunci. Buat versi baru untuk mengubah nilainya.");
    const data = { ...patch.data, versi: { id, label: patch.label.trim(), status: patch.status, sumber: patch.sumber } };
    const next: RefVersiLocal = { ...cur, label: patch.label.trim(), sumber: patch.sumber, catatan: patch.catatan, status: patch.status, data };
    await d.refVersi.put(next);
    const diff = diffFields(
      { label: cur.label, sumber: cur.sumber, catatan: cur.catatan, status: cur.status, ...cur.data } as never,
      { label: next.label, sumber: next.sumber, catatan: next.catatan, status: next.status, ...next.data } as never,
      ["versi"],
    );
    if (diff) {
      await d.audit.add({
        id: newId(), tabel: "ref_versi", recordId: id, aksi: "UPDATE", userId: actor.userId, userNama: actor.nama,
        waktu: now(), nilaiLama: diff.lama, nilaiBaru: diff.baru, refVersiId: id,
      });
    }
  });
}

/** Makes a version the active one (and locks it). The previous active version stays available for old records. */
export async function activateVersion(id: string, actor: Actor & { role: string }): Promise<string[]> {
  requireAdmin(actor.role);
  const d = db();
  const v = await d.refVersi.get(id);
  if (!v) throw new WorkflowError("versi_tidak_ditemukan");
  const errors = validateReference(v.data);
  if (errors.length > 0) return errors;
  await d.transaction("rw", d.refVersi, d.audit, async () => {
    const prev = await d.refVersi.filter((x) => x.aktif && x.id !== id).toArray();
    for (const p of prev) await d.refVersi.update(p.id, { aktif: false });
    await d.refVersi.update(id, { aktif: true, terkunci: true });
    await d.audit.add({
      id: newId(), tabel: "ref_versi", recordId: id, aksi: "UPDATE", userId: actor.userId, userNama: actor.nama,
      waktu: now(), nilaiLama: { aktif: false }, nilaiBaru: { aktif: true, menggantikan: prev.map((p) => p.label) }, refVersiId: id,
    });
  });
  return [];
}

export async function deleteVersion(id: string, actor: Actor & { role: string }): Promise<void> {
  requireAdmin(actor.role);
  const d = db();
  const v = await d.refVersi.get(id);
  if (!v) return;
  if (v.terkunci) throw new WorkflowError("versi_terkunci", "Versi yang pernah diaktifkan tidak dapat dihapus.");
  await d.refVersi.delete(id);
  await writeAudit({
    tabel: "ref_versi", recordId: id, aksi: "DELETE", userId: actor.userId, userNama: actor.nama,
    nilaiLama: { label: v.label }, nilaiBaru: null, refVersiId: id,
  });
}
