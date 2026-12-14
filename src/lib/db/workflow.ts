/**
 * Local implementation of the record workflow: Draft → Diajukan → Divalidasi / Dikembalikan → Ditutup.
 * Mirrors the database guards in supabase/migrations (the database stays the source of truth once synced):
 * role checks, validator ≠ assessor, return needs a comment, close needs required fields + validated final values.
 */
import { assessIncident, type ComponentDraft } from "../calc/assess";
import { checkClosure, describeMasalah, type ClosureResult } from "../calc/closure";
import { findRule } from "../calc/required-rules";
import { rulesOf, type ReferenceData } from "../calc/reference";
import { canTransition, type Role } from "../calc/status";
import { summarize } from "../calc/summary";
import { buildSnapshot } from "../snapshot";
import {
  db, dapatDiubah, newId, saveKejadian, WorkflowError, type Actor, type KejadianLocal, type KomentarLocal,
} from "./local";
import { getActiveVersion } from "./reference-store";

export type ActorR = Actor & { role: Role };
const now = () => new Date().toISOString();

async function load(id: string): Promise<KejadianLocal> {
  const k = await db().kejadian.get(id);
  if (!k) throw new WorkflowError("tidak_ditemukan", "Kejadian tidak ditemukan.");
  return k;
}

/** The reference version a record was assessed with (falls back to the active one). */
export async function referenceFor(k: Pick<KejadianLocal, "refVersiId" | "snapshot">): Promise<ReferenceData> {
  const id = k.snapshot?.refVersiId ?? k.refVersiId;
  if (id) {
    const v = await db().refVersi.get(id);
    if (v) return v.data;
  }
  const active = await getActiveVersion();
  if (!active) throw new WorkflowError("referensi_tidak_ada", "Data referensi belum tersedia.");
  return active.data;
}

/** Closure check for a stored record, using its own reference version's rules. Pure given its inputs. */
export function closureOf(k: KejadianLocal, ref: ReferenceData, tutup: boolean): ClosureResult {
  const aturan = findRule(rulesOf(ref), k.jenisObjek);
  return checkClosure(
    {
      jam: k.jam, lat: k.lat, lng: k.lng, luas_terdampak_m2: k.luasTerdampakM2, penyebab: k.penyebab,
      kolom_tidak_diisi: {
        jam: k.kolomTidakDiisi.jam ?? "", lat: k.kolomTidakDiisi.lat ?? "", lng: k.kolomTidakDiisi.lng ?? "",
        luas_terdampak_m2: k.kolomTidakDiisi.luasTerdampakM2 ?? "", penyebab: k.kolomTidakDiisi.penyebab ?? "",
      },
      pendataan_berlanjut: k.pendataanBerlanjut,
    },
    k.komponen.map((c) => ({ id: c.id, keputusan: c.keputusan, nilai_final: c.nilaiFinal })),
    { tutup, taksiranWajib: aturan?.kewajiban === "wajib" },
  );
}

const isReviewer = (r: Role) => r === "validator" || r === "admin" || r === "system_admin";

function guardStatus(k: KejadianLocal, to: KejadianLocal["status"], role: Role) {
  if (k.status === "ditutup") throw new WorkflowError("record_sudah_ditutup", "Record sudah ditutup dan tidak dapat diubah.");
  if (!canTransition(k.status, to, role)) {
    throw new WorkflowError("transisi_tidak_valid", `Peran ini tidak dapat mengubah status dari ${k.status} ke ${to}.`);
  }
}

function describeAll(c: ClosureResult): string {
  return c.masalah.map(describeMasalah).join(" ");
}

// ------------------------------------------------------------------ officer

/** Officer submits a draft (or a returned record). The result is frozen together with the reference version. */
export async function ajukan(id: string, ref: ReferenceData, actor: ActorR): Promise<void> {
  const k = await load(id);
  guardStatus(k, "diajukan", actor.role);
  if (actor.role === "petugas" && k.dibuatOleh !== actor.userId) throw new WorkflowError("bukan_pemilik", "Record ini dibuat petugas lain.");
  const a = assessIncident(k.jenisObjek, k.komponen, ref);
  if (a.belumSiap.length > 0) throw new WorkflowError("belum_lengkap", "Data penilaian belum lengkap.");
  if (k.penilai.trim() === "") throw new WorkflowError("penilai_wajib", "Nama penilai wajib diisi.");
  if (k.pendataanBerlanjut && !k.tindakLanjutTanggal) throw new WorkflowError("tindak_lanjut_wajib", "Tanggal tindak lanjut wajib diisi.");

  const snapshot = buildSnapshot(k, ref, now());
  // If the basis of a validated value changed after it was returned, that validation no longer applies.
  const before = new Map((k.snapshot?.komponen ?? []).map((s) => [s.id, s]));
  const komponen: ComponentDraft[] = k.komponen.map((c) => {
    const old = before.get(c.id);
    const cur = snapshot.komponen.find((s) => s.id === c.id);
    const changed = !old || !cur || old.nilaiAwal !== cur.nilaiAwal || old.nilaiMin !== cur.nilaiMin
      || old.nilaiMax !== cur.nilaiMax || old.basis !== cur.basis || old.keputusan !== cur.keputusan;
    return changed && c.nilaiFinal !== null
      ? { ...c, nilaiFinal: null, alasanRevisi: "", validatorId: null, validatorNama: null, tanggalValidasi: null }
      : c;
  });
  await saveKejadian(
    {
      ...k, komponen, status: "diajukan", catatanPengembalian: null, refVersiId: ref.versi.id, snapshot,
      // Asset saved is derived (value before - loss); cached for server-side reports. Older records may hold a manual figure.
      nilaiAsetDiselamatkan: summarize(komponen, a.perKomponen).total.selamat.tengah,
    },
    actor, { refId: ref.versi.id, transition: true },
  );
}

/** Marks data collection as finished (clears the follow-up reminder). */
export async function tandaiPendataanSelesai(id: string, actor: ActorR): Promise<void> {
  const k = await load(id);
  if (k.status === "ditutup") throw new WorkflowError("record_sudah_ditutup", "Record sudah ditutup dan tidak dapat diubah.");
  const owner = actor.role === "petugas" && k.dibuatOleh === actor.userId && dapatDiubah(k.status);
  if (!owner && !isReviewer(actor.role)) throw new WorkflowError("peran_tidak_diizinkan", "Peran ini tidak dapat mengubah status pendataan.");
  await saveKejadian({ ...k, pendataanBerlanjut: false, tindakLanjutTanggal: null }, actor);
}

// ------------------------------------------------------------------ reviewer

/** Validator sets the final value of one component. Stamps who and when from the session, never from the form. */
export async function tetapkanNilaiFinal(
  id: string, komponenId: string, nilaiFinal: number, alasanRevisi: string, actor: ActorR,
): Promise<void> {
  const k = await load(id);
  if (k.status === "ditutup") throw new WorkflowError("record_sudah_ditutup", "Record sudah ditutup dan tidak dapat diubah.");
  if (!isReviewer(actor.role)) throw new WorkflowError("hanya_validator", "Hanya validator yang dapat menetapkan nilai final.");
  if (k.status !== "diajukan" && k.status !== "divalidasi") throw new WorkflowError("status_tidak_sesuai", "Nilai final hanya dapat ditetapkan pada record yang diajukan.");
  if (actor.role !== "system_admin" && k.penilaiId !== null && k.penilaiId === actor.userId) {
    throw new WorkflowError("validator_sama_dengan_penilai", "Validator tidak boleh sama dengan penilai.");
  }
  const c = k.komponen.find((x) => x.id === komponenId);
  const snap = k.snapshot?.komponen.find((x) => x.id === komponenId);
  if (!c || !snap || c.keputusan !== "ditaksir" || snap.nilaiAwal === null) {
    throw new WorkflowError("komponen_tidak_valid", "Komponen ini tidak memiliki nilai yang dapat ditetapkan.");
  }
  if (!Number.isSafeInteger(nilaiFinal) || nilaiFinal < 0) throw new WorkflowError("nilai_tidak_valid", "Nilai final harus rupiah bulat, tidak negatif.");
  if (nilaiFinal !== snap.nilaiAwal && alasanRevisi.trim() === "") {
    throw new WorkflowError("alasan_revisi_wajib", "Nilai final berbeda dari nilai awal; alasan revisi wajib diisi.");
  }
  const komponen = k.komponen.map((x) =>
    x.id === komponenId
      ? { ...x, nilaiFinal, alasanRevisi: nilaiFinal === snap.nilaiAwal ? "" : alasanRevisi.trim(), validatorId: actor.userId, validatorNama: actor.nama, tanggalValidasi: now() }
      : x);
  await saveKejadian({ ...k, komponen }, actor);
}

export async function validasi(id: string, actor: ActorR): Promise<void> {
  const k = await load(id);
  guardStatus(k, "divalidasi", actor.role);
  if (actor.role !== "system_admin" && k.penilaiId !== null && k.penilaiId === actor.userId) throw new WorkflowError("validator_sama_dengan_penilai", "Validator tidak boleh sama dengan penilai.");
  const c = closureOf(k, await referenceFor(k), false);
  if (!c.siap) throw new WorkflowError("validasi_ditolak", describeAll(c));
  await saveKejadian({ ...k, status: "divalidasi" }, actor, { transition: true });
}

export async function kembalikan(id: string, komentar: string, actor: ActorR): Promise<void> {
  const k = await load(id);
  guardStatus(k, "dikembalikan", actor.role);
  if (komentar.trim() === "") throw new WorkflowError("komentar_wajib", "Komentar wajib diisi saat mengembalikan record.");
  await saveKejadian({ ...k, status: "dikembalikan", catatanPengembalian: komentar.trim() }, actor, { transition: true });
  await tambahKomentar(id, komentar, actor);
}

export async function tutup(id: string, actor: ActorR): Promise<void> {
  const k = await load(id);
  guardStatus(k, "ditutup", actor.role);
  const c = closureOf(k, await referenceFor(k), true);
  if (!c.siap) throw new WorkflowError("tutup_ditolak", describeAll(c));
  await saveKejadian({ ...k, status: "ditutup", ditutupPada: now() }, actor, { transition: true });
}

export async function tambahKomentar(kejadianId: string, isi: string, actor: Actor): Promise<void> {
  if (isi.trim() === "") throw new WorkflowError("komentar_wajib", "Komentar tidak boleh kosong.");
  const row: KomentarLocal = { id: newId(), kejadianId, penulisId: actor.userId, penulisNama: actor.nama, isi: isi.trim(), waktu: now() };
  await db().komentar.add(row);
}
