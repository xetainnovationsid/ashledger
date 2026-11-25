/** Aggregations for the recap and data-quality dashboards. Pure; inputs are plain facts, outputs are plain numbers. */
import { detectRoundNumbers, fieldCompleteness, valuationQuality, type ValuationRow } from "./quality";

export interface ComponentFacts {
  keputusan: "ditaksir" | "tidak_ditaksir";
  /** From the frozen snapshot taken at submission. Null for unassessed components. */
  nilaiAwal: number | null;
  nilaiMin: number | null;
  nilaiMax: number | null;
  nilaiFinal: number | null;
  basis: string | null;
  validator: string | null;
}

export interface IncidentFacts {
  id: string;
  tanggal: string; // YYYY-MM-DD
  kecamatan: string;
  jenisObjek: string;
  penyebab: string | null;
  jam: string | null;
  lat: number | null;
  lng: number | null;
  luasM2: number | null;
  korbanLuka: number;
  korbanMeninggal: number;
  nilaiAsetDiselamatkan: number | null;
  status: "draft" | "diajukan" | "divalidasi" | "dikembalikan" | "ditutup";
  /** Number of required fields left blank with a recorded reason. */
  alasanKolomKosong: number;
  komponen: ComponentFacts[];
}

export interface IncidentValue {
  /** Sum of validated final values, when every assessed component has one. */
  final: number | null;
  /** Initial estimate (sum of mid values) while not yet final. */
  awal: { min: number; tengah: number; max: number } | null;
}

/** Value of one incident: final if fully validated, otherwise its initial estimate range. Null when nothing was assessed yet. */
export function incidentValue(i: IncidentFacts): IncidentValue {
  const assessed = i.komponen.filter((c) => c.keputusan === "ditaksir" && c.nilaiAwal !== null);
  if (assessed.length === 0) return { final: null, awal: null };
  if (assessed.every((c) => c.nilaiFinal !== null)) {
    return { final: assessed.reduce((s, c) => s + (c.nilaiFinal as number), 0), awal: null };
  }
  return {
    final: null,
    awal: {
      min: assessed.reduce((s, c) => s + (c.nilaiMin ?? 0), 0),
      tengah: assessed.reduce((s, c) => s + (c.nilaiAwal as number), 0),
      max: assessed.reduce((s, c) => s + (c.nilaiMax ?? 0), 0),
    },
  };
}

export interface Bucket {
  kunci: string;
  jumlah: number;
  /** Validated final value. */
  final: number;
  /** Initial estimate (mid value) of incidents not yet final. */
  belumFinal: number;
}

export interface Rekap {
  jumlahKejadian: number;
  jumlahBerNilai: number;
  jumlahFinal: number;
  totalFinal: number;
  totalBelumFinal: { min: number; tengah: number; max: number };
  totalLuasM2: number;
  /** Value per m² over incidents that have both a value and an area. Uses final or, if not final, the mid estimate. */
  nilaiPerM2: number | null;
  rataPerKejadian: number | null;
  asetDiselamatkan: number;
  korbanLuka: number;
  korbanMeninggal: number;
  perBulan: Bucket[];
  perKecamatan: Bucket[];
  perJenisObjek: Bucket[];
  perPenyebab: Bucket[];
}

function bucketize(items: { key: string; v: IncidentValue }[]): Bucket[] {
  const m = new Map<string, Bucket>();
  for (const { key, v } of items) {
    const b = m.get(key) ?? { kunci: key, jumlah: 0, final: 0, belumFinal: 0 };
    b.jumlah += 1;
    b.final += v.final ?? 0;
    b.belumFinal += v.awal?.tengah ?? 0;
    m.set(key, b);
  }
  return [...m.values()];
}

export interface RekapFilter {
  tahun?: number;
  /** Drafts are not counted by default: they are not yet submitted. */
  termasukDraft?: boolean;
}

export function filterIncidents(all: IncidentFacts[], f: RekapFilter = {}): IncidentFacts[] {
  return all.filter((i) => (f.termasukDraft || i.status !== "draft") && (f.tahun === undefined || Number(i.tanggal.slice(0, 4)) === f.tahun));
}

export function rekap(all: IncidentFacts[], filter: RekapFilter = {}): Rekap {
  const items = filterIncidents(all, filter);
  const withV = items.map((i) => ({ i, v: incidentValue(i) }));
  const berNilai = withV.filter((x) => x.v.final !== null || x.v.awal !== null);

  const totalBelum = { min: 0, tengah: 0, max: 0 };
  let totalFinal = 0;
  let jumlahFinal = 0;
  for (const { v } of withV) {
    if (v.final !== null) { totalFinal += v.final; jumlahFinal += 1; }
    else if (v.awal) { totalBelum.min += v.awal.min; totalBelum.tengah += v.awal.tengah; totalBelum.max += v.awal.max; }
  }

  const effective = (v: IncidentValue) => v.final ?? v.awal?.tengah ?? null;
  const pairs = berNilai.filter((x) => (x.i.luasM2 ?? 0) > 0);
  const sumNilaiPairs = pairs.reduce((s, x) => s + (effective(x.v) as number), 0);
  const sumLuasPairs = pairs.reduce((s, x) => s + (x.i.luasM2 as number), 0);
  const sumNilai = berNilai.reduce((s, x) => s + (effective(x.v) as number), 0);

  const group = (keyOf: (i: IncidentFacts) => string) =>
    bucketize(withV.map(({ i, v }) => ({ key: keyOf(i), v })));

  return {
    jumlahKejadian: items.length,
    jumlahBerNilai: berNilai.length,
    jumlahFinal,
    totalFinal,
    totalBelumFinal: totalBelum,
    totalLuasM2: items.reduce((s, i) => s + (i.luasM2 ?? 0), 0),
    nilaiPerM2: sumLuasPairs > 0 ? Math.round(sumNilaiPairs / sumLuasPairs) : null,
    rataPerKejadian: berNilai.length > 0 ? Math.round(sumNilai / berNilai.length) : null,
    asetDiselamatkan: items.reduce((s, i) => s + (i.nilaiAsetDiselamatkan ?? 0), 0),
    korbanLuka: items.reduce((s, i) => s + i.korbanLuka, 0),
    korbanMeninggal: items.reduce((s, i) => s + i.korbanMeninggal, 0),
    perBulan: group((i) => i.tanggal.slice(0, 7)).sort((a, b) => a.kunci.localeCompare(b.kunci)),
    perKecamatan: group((i) => i.kecamatan.trim() || "Belum dicatat").sort((a, b) => b.final + b.belumFinal - (a.final + a.belumFinal)),
    perJenisObjek: group((i) => i.jenisObjek).sort((a, b) => b.jumlah - a.jumlah),
    perPenyebab: group((i) => i.penyebab ?? "belum_ditentukan").sort((a, b) => b.jumlah - a.jumlah),
  };
}

// ------------------------------------------------------------------ CSV

/** Quotes a cell and neutralises spreadsheet formulas (cells starting with = + - @ are prefixed with an apostrophe). */
export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/**
 * Per-incident export for recap. Deliberately excludes street address and coordinates: the recap works at
 * district level, so the file can be shared without exposing victims' exact locations.
 */
export function rekapCsv(all: IncidentFacts[], filter: RekapFilter = {}): string {
  const header = [
    "tanggal", "kecamatan", "jenis_objek", "penyebab", "luas_terdampak_m2", "status",
    "nilai_final_rp", "taksiran_awal_min_rp", "taksiran_awal_tengah_rp", "taksiran_awal_max_rp",
    "aset_diselamatkan_rp", "korban_luka", "korban_meninggal",
  ];
  const rows = filterIncidents(all, filter)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    .map((i) => {
      const v = incidentValue(i);
      return [
        i.tanggal, i.kecamatan, i.jenisObjek, i.penyebab ?? "", i.luasM2, i.status,
        v.final, v.awal?.min ?? null, v.awal?.tengah ?? null, v.awal?.max ?? null,
        i.nilaiAsetDiselamatkan, i.korbanLuka, i.korbanMeninggal,
      ];
    });
  return toCsv(header, rows);
}

// ------------------------------------------------------------------ data quality

export interface Kualitas {
  jumlahKejadian: number;
  /** Percent of incidents with each field filled. Fields left blank with a recorded reason do not count as filled. */
  kelengkapan: { jam: number; koordinat: number; luas: number; penyebab: number; kerugian: number };
  jumlahKomponenDitaksir: number;
  persenBerBasis: number;
  persenTervalidasi: number;
  angkaBulat: { jumlah: number; persen: number; berulang: { nilai: number; jumlah: number }[] };
  rataSelisihAbsolut: number | null;
  rataSelisihPersen: number | null;
  keputusanTidakDitaksir: number;
  kolomKosongBerAlasan: number;
}

export function kualitasData(all: IncidentFacts[], filter: RekapFilter = {}): Kualitas {
  const items = filterIncidents(all, filter);
  const rows = items.map((i) => ({
    jam: i.jam,
    koordinat: i.lat !== null && i.lng !== null ? "ada" : null,
    luas: i.luasM2,
    penyebab: i.penyebab,
    kerugian: incidentValue(i).final !== null || incidentValue(i).awal !== null ? "ada" : null,
  }));
  const c = fieldCompleteness(rows, ["jam", "koordinat", "luas", "penyebab", "kerugian"]).persenTerisi;

  const komponen = items.flatMap((i) => i.komponen.filter((k) => k.keputusan === "ditaksir"));
  const vrows: ValuationRow[] = komponen.map((k) => ({
    basis_penilaian: k.basis, nilai_awal: k.nilaiAwal, nilai_final: k.nilaiFinal, validator: k.validator,
  }));
  const vq = valuationQuality(vrows);
  const round = detectRoundNumbers(komponen.map((k) => k.nilaiAwal).filter((n): n is number => n !== null));

  return {
    jumlahKejadian: items.length,
    kelengkapan: { jam: c.jam, koordinat: c.koordinat, luas: c.luas, penyebab: c.penyebab, kerugian: c.kerugian },
    jumlahKomponenDitaksir: komponen.length,
    persenBerBasis: vq.persenBerBasis,
    persenTervalidasi: vq.persenTervalidasi,
    angkaBulat: { jumlah: round.jumlahBulat, persen: round.persenBulat, berulang: round.berulang },
    rataSelisihAbsolut: vq.rataSelisihAbsolut,
    rataSelisihPersen: vq.rataSelisihPersen,
    keputusanTidakDitaksir: items.reduce((s, i) => s + i.komponen.filter((k) => k.keputusan === "tidak_ditaksir").length, 0),
    kolomKosongBerAlasan: items.reduce((s, i) => s + i.alasanKolomKosong, 0),
  };
}
