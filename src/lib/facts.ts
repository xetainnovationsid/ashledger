import type { IncidentFacts } from "./calc/dashboard";
import type { KejadianLocal } from "./db/local";

const FIELD_KEYS = ["jam", "lat", "lng", "luasTerdampakM2", "penyebab"] as const;

/** Reduces a stored incident to the plain facts the dashboards need. Values come from the frozen submission snapshot. */
export function toFacts(k: KejadianLocal): IncidentFacts {
  return {
    id: k.id,
    tanggal: k.tanggal,
    kecamatan: k.kecamatan,
    jenisObjek: k.jenisObjek,
    penyebab: k.penyebab,
    jam: k.jam,
    lat: k.lat,
    lng: k.lng,
    luasM2: k.luasTerdampakM2,
    korbanLuka: k.korbanLuka,
    korbanMeninggal: k.korbanMeninggal,
    nilaiAsetDiselamatkan: k.nilaiAsetDiselamatkan,
    status: k.status,
    alasanKolomKosong: FIELD_KEYS.filter((f) => k[f] === null && (k.kolomTidakDiisi[f] ?? "").trim() !== "").length,
    penilai: k.penilai,
    refLabel: k.snapshot?.refLabel ?? null,
    taksirCepat: k.taksirCepat,
    pendataanBerlanjut: k.pendataanBerlanjut,
    tindakLanjutTanggal: k.tindakLanjutTanggal,
    isDummy: k.isDummy,
    ditutupPada: k.ditutupPada,
    syncState: k.syncState,
    syncError: k.syncError,
    updatedAt: k.updatedAt,
    komponen: k.komponen.map((c) => {
      const s = k.snapshot?.komponen.find((x) => x.id === c.id);
      return {
        kategori: c.kategori,
        keputusan: c.keputusan,
        nilaiSebelum: c.keputusan === "ditaksir" ? (s?.nilaiSebelum ?? null) : null,
        nilaiAwal: s?.nilaiAwal ?? null,
        nilaiMin: s?.nilaiMin ?? null,
        nilaiMax: s?.nilaiMax ?? null,
        nilaiFinal: c.nilaiFinal,
        basis: c.keputusan === "ditaksir" ? (s?.basis ?? c.basis) : null,
        validator: c.validatorId,
      };
    }),
  };
}
