/** Aggregations for the recap and data-quality dashboards. Pure; inputs are plain facts, outputs are plain numbers. */
import type { KategoriAset } from "./assess";
import { detectRoundNumbers, fieldCompleteness, valuationQuality, type ValuationRow } from "./quality";
import { groupOf, type KelompokKunci } from "./summary";

export interface ComponentFacts {
  kategori: KategoriAset;
  keputusan: "ditaksir" | "tidak_ditaksir";
  /** Value before the incident, from the frozen snapshot. Null for older records and unassessed components. */
  nilaiSebelum: number | null;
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
  /** Optional metadata for richer tabular recap inspection. */
  penilai?: string;
  refLabel?: string | null;
  taksirCepat?: boolean;
  pendataanBerlanjut?: boolean;
  tindakLanjutTanggal?: string | null;
  isDummy?: boolean;
  ditutupPada?: string | null;
  syncState?: "lokal" | "menunggu" | "tersinkron" | "konflik";
  syncError?: string | null;
  updatedAt?: string | null;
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

/** Loss of one component as counted in the recap: the validated final value if there is one, otherwise the mid estimate. */
const lossOf = (c: ComponentFacts): number | null => c.nilaiFinal ?? c.nilaiAwal;

/** Loss of an incident split into building, contents and other. Indirect losses are never part of it. */
export function incidentPerKelompok(i: IncidentFacts): Record<KelompokKunci, number> {
  const out: Record<KelompokKunci, number> = { bangunan: 0, isi: 0, lainnya: 0 };
  for (const c of i.komponen) {
    const v = c.keputusan === "ditaksir" ? lossOf(c) : null;
    if (v !== null) out[groupOf(c.kategori)] += v;
  }
  return out;
}

/** Sum of the values before the incident, or null when no component has one (older records). */
export function incidentSebelum(i: IncidentFacts): number | null {
  const parts = i.komponen.filter((c) => c.keputusan === "ditaksir" && c.nilaiSebelum !== null);
  return parts.length > 0 ? parts.reduce((s, c) => s + (c.nilaiSebelum as number), 0) : null;
}

/**
 * Asset saved = value before the incident - loss, per component and never below zero.
 * Older records without a value before fall back to the figure that was typed in back then.
 */
export function incidentSelamat(i: IncidentFacts): number | null {
  const parts = i.komponen.filter((c) => c.keputusan === "ditaksir" && c.nilaiSebelum !== null && lossOf(c) !== null);
  if (parts.length === 0) return i.nilaiAsetDiselamatkan;
  return parts.reduce((s, c) => s + Math.max(0, (c.nilaiSebelum as number) - (lossOf(c) as number)), 0);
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
  /** Total value before the incidents, over incidents that have one. */
  totalSebelum: number;
  /** Derived: value before - loss, summed. */
  asetDiselamatkan: number;
  /** Loss split into building, contents and other (final if validated, otherwise the mid estimate). */
  perKelompok: Record<KelompokKunci, number>;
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
    totalSebelum: items.reduce((s, i) => s + (incidentSebelum(i) ?? 0), 0),
    asetDiselamatkan: items.reduce((s, i) => s + (incidentSelamat(i) ?? 0), 0),
    perKelompok: items.reduce(
      (acc, i) => {
        const p = incidentPerKelompok(i);
        return { bangunan: acc.bangunan + p.bangunan, isi: acc.isi + p.isi, lainnya: acc.lainnya + p.lainnya };
      },
      { bangunan: 0, isi: 0, lainnya: 0 },
    ),
    korbanLuka: items.reduce((s, i) => s + i.korbanLuka, 0),
    korbanMeninggal: items.reduce((s, i) => s + i.korbanMeninggal, 0),
    perBulan: group((i) => i.tanggal.slice(0, 7)).sort((a, b) => a.kunci.localeCompare(b.kunci)),
    perKecamatan: group((i) => i.kecamatan.trim() || "Belum dicatat").sort((a, b) => b.final + b.belumFinal - (a.final + a.belumFinal)),
    perJenisObjek: group((i) => i.jenisObjek).sort((a, b) => b.jumlah - a.jumlah),
    perPenyebab: group((i) => i.penyebab ?? "belum_ditentukan").sort((a, b) => b.jumlah - a.jumlah),
  };
}

// ------------------------------------------------------------------ Tabular & CSV

export interface RekapRow {
  id: string;
  tanggal: string;
  jam: string | null;
  kecamatan: string;
  jenisObjek: string;
  penyebab: string | null;
  luasM2: number | null;
  nilaiPerM2: number | null;
  status: IncidentFacts["status"];
  penilai: string | null;
  refLabel: string | null;
  taksirCepat: boolean;
  pendataanBerlanjut: boolean;
  tindakLanjutTanggal: string | null;
  isDummy: boolean;
  jumlahKomponen: number;
  jumlahKomponenDitaksir: number;
  jumlahKomponenFinal: number;
  basisPenilaian: string[];
  nilaiFinal: number | null;
  taksiranMin: number | null;
  taksiranTengah: number | null;
  taksiranMax: number | null;
  nilaiSebelum: number | null;
  kerugianBangunan: number | null;
  kerugianIsi: number | null;
  kerugianLainnya: number | null;
  asetDiselamatkan: number | null;
  korbanLuka: number;
  korbanMeninggal: number;
  ditutupPada: string | null;
  syncState: "lokal" | "menunggu" | "tersinkron" | "konflik" | null;
  syncError: string | null;
  updatedAt: string | null;
}

/**
 * Per-incident tabular rows for the recap view and CSV export. Deliberately excludes street address,
 * coordinates, and free-text notes: the recap works at district level so it can be viewed and shared
 * without exposing victims' exact locations.
 */
export function rekapRows(all: IncidentFacts[], filter: RekapFilter = {}): RekapRow[] {
  return filterIncidents(all, filter)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    .map((i) => {
      const v = incidentValue(i);
      const k = incidentPerKelompok(i);
      const assessed = v.final !== null || v.awal !== null;
      const effective = v.final ?? v.awal?.tengah ?? null;
      const nilaiPerM2 = effective !== null && (i.luasM2 ?? 0) > 0 ? Math.round(effective / (i.luasM2 as number)) : null;
      const ditaksir = i.komponen.filter((c) => c.keputusan === "ditaksir");
      const basisPenilaian = [...new Set(ditaksir.map((c) => c.basis).filter((b): b is string => Boolean(b)))];
      return {
        id: i.id,
        tanggal: i.tanggal,
        jam: i.jam,
        kecamatan: i.kecamatan,
        jenisObjek: i.jenisObjek,
        penyebab: i.penyebab,
        luasM2: i.luasM2,
        nilaiPerM2,
        status: i.status,
        penilai: i.penilai?.trim() ? i.penilai.trim() : null,
        refLabel: i.refLabel ?? null,
        taksirCepat: Boolean(i.taksirCepat),
        pendataanBerlanjut: Boolean(i.pendataanBerlanjut),
        tindakLanjutTanggal: i.tindakLanjutTanggal ?? null,
        isDummy: Boolean(i.isDummy),
        jumlahKomponen: i.komponen.length,
        jumlahKomponenDitaksir: ditaksir.length,
        jumlahKomponenFinal: ditaksir.filter((c) => c.nilaiFinal !== null).length,
        basisPenilaian,
        nilaiFinal: v.final,
        taksiranMin: v.awal?.min ?? null,
        taksiranTengah: v.awal?.tengah ?? null,
        taksiranMax: v.awal?.max ?? null,
        nilaiSebelum: incidentSebelum(i),
        kerugianBangunan: assessed ? k.bangunan : null,
        kerugianIsi: assessed ? k.isi : null,
        kerugianLainnya: assessed ? k.lainnya : null,
        asetDiselamatkan: incidentSelamat(i),
        korbanLuka: i.korbanLuka,
        korbanMeninggal: i.korbanMeninggal,
        ditutupPada: i.ditutupPada ?? null,
        syncState: i.syncState ?? null,
        syncError: i.syncError ?? null,
        updatedAt: i.updatedAt ?? null,
      };
    });
}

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
    "nilai_sebelum_rp", "kerugian_bangunan_rp", "kerugian_isi_rp", "kerugian_lainnya_rp", "aset_diselamatkan_rp",
    "korban_luka", "korban_meninggal",
  ];
  // Free-text notes (including indirect losses) are never exported: they may identify people.
  const rows = rekapRows(all, filter).map((r) => [
    r.tanggal, r.kecamatan, r.jenisObjek, r.penyebab ?? "", r.luasM2, r.status,
    r.nilaiFinal, r.taksiranMin, r.taksiranTengah, r.taksiranMax,
    r.nilaiSebelum, r.kerugianBangunan, r.kerugianIsi, r.kerugianLainnya,
    r.asetDiselamatkan, r.korbanLuka, r.korbanMeninggal,
  ]);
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
