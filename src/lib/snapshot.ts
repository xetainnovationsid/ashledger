import { assessIncident, verificationOf } from "./calc/assess";
import type { ReferenceData } from "./calc/reference";
import type { KejadianLocal } from "./db/local";

/** Freezes the computed result of an incident together with the reference version used. Pure. */
export function buildSnapshot(k: KejadianLocal, ref: ReferenceData, at: string): NonNullable<KejadianLocal["snapshot"]> {
  const a = assessIncident(k.jenisObjek, k.komponen, ref);
  return {
    dibuatPada: at,
    refVersiId: ref.versi.id,
    refLabel: ref.versi.label,
    komponen: k.komponen.map((c) => {
      const r = a.perKomponen[c.id]?.result;
      const ditaksir = c.keputusan === "ditaksir" && r?.nilai;
      return {
        id: c.id,
        kategori: c.kategori,
        keputusan: c.keputusan,
        basis: c.keputusan === "ditaksir" ? c.basis : null,
        statusVerifikasi: verificationOf(c),
        nilaiAwal: ditaksir ? r.nilai!.tengah : null,
        nilaiMin: ditaksir ? r.nilai!.min : null,
        nilaiMax: ditaksir ? r.nilai!.max : null,
        nilaiSebelum: ditaksir ? (r.nilaiSebelum ?? null) : null,
        nilaiSebelumManual: ditaksir ? (r.nilaiSebelumManual ?? false) : false,
        rincian: r?.rincian ?? [],
        alasanTidakDitaksir: c.keputusan === "tidak_ditaksir" ? c.alasanTidakDitaksir.trim() : null,
      };
    }),
  };
}
