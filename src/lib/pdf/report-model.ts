/** Builds the data for the per-incident PDF report. Pure: no rendering, no database access. */
import { assessIncident, KATEGORI_LABEL, verificationOf } from "../calc/assess";
import type { ReferenceData } from "../calc/reference";
import type { Range } from "../calc/types";
import type { KejadianLocal, KomentarLocal } from "../db/local";
import { BASIS_LABEL, STATUS_LABEL, jenisLabel, penyebabLabel, formatNumber } from "../labels";
import { formatRupiah } from "../money";

export interface ReportPhoto {
  dataUrl: string;
  keterangan: string;
}

export interface ReportComponent {
  judul: string;
  ditaksir: boolean;
  basis: string | null;
  verifikasi: string | null;
  rentang: Range | null;
  rincian: { label: string; rumus: string; nilai: string }[];
  final: { nilai: string; oleh: string; tanggal: string; alasanRevisi: string } | null;
  alasanTidakDitaksir: string | null;
  pembanding: string | null;
}

export interface ReportModel {
  judul: string;
  dataContoh: boolean;
  dibuatPada: string;
  ringkasan: { label: string; nilai: string }[];
  total: Range | null;
  totalFinal: string | null;
  tidakDitaksir: { judul: string; alasan: string }[];
  komponen: ReportComponent[];
  foto: ReportPhoto[];
  validasi: { status: string; validator: string; tanggal: string } | null;
  catatan: { oleh: string; waktu: string; isi: string }[];
  referensi: { label: string; status: string; sumber: string };
  metodologi: string[];
}

export const METODOLOGI_SINGKAT = [
  "Nilai bangunan = luas terdampak × harga satuan per m² × tingkat kerusakan × faktor depresiasi umur.",
  "Nilai isi bangunan, kendaraan, mesin, dan stok = jumlah × nilai pasar per unit × persentase kerusakan, dijumlahkan per item.",
  "Hasil disajikan sebagai rentang (minimum, nilai tengah, maksimum) mengikuti rentang persentase tingkat kerusakan pada data referensi.",
  "Komponen yang sengaja tidak ditaksir dicatat bersama alasannya dan tidak dihitung sebagai nol.",
  "Nilai final ditetapkan validator yang berbeda dari penilai; validator dan tanggal validasi dicatat.",
  "Harga satuan, faktor depresiasi, dan rentang kerusakan berasal dari data referensi yang dapat diubah admin dan berstatus perlu divalidasi DPKP sampai ditandai tervalidasi. Angka tersebut bukan tarif atau standar resmi.",
];

const dateTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
const dateOnly = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" });

export function buildReportModel(
  k: KejadianLocal,
  ref: ReferenceData,
  foto: ReportPhoto[],
  komentar: KomentarLocal[],
  nowIso: string,
): ReportModel {
  const a = assessIncident(k.jenisObjek, k.komponen, ref);
  const row = (label: string, nilai: string) => ({ label, nilai });

  const komponen: ReportComponent[] = k.komponen.map((c) => {
    const r = a.perKomponen[c.id]?.result;
    const ditaksir = c.keputusan === "ditaksir";
    return {
      judul: KATEGORI_LABEL[c.kategori],
      ditaksir,
      basis: ditaksir && c.basis ? BASIS_LABEL[c.basis] : null,
      verifikasi: ditaksir ? (verificationOf(c) === "terverifikasi" ? "Terverifikasi" : "Keterangan pemilik") : null,
      rentang: ditaksir ? (r?.nilai ?? null) : null,
      rincian: (r?.rincian ?? []).map((l) => ({
        label: l.label, rumus: l.rumus,
        nilai: `${formatRupiah(l.nilai.min)} / ${formatRupiah(l.nilai.tengah)} / ${formatRupiah(l.nilai.max)}`,
      })),
      final: c.nilaiFinal !== null
        ? {
            nilai: formatRupiah(c.nilaiFinal),
            oleh: c.validatorNama ?? "-",
            tanggal: c.tanggalValidasi ? dateOnly(c.tanggalValidasi) : "-",
            alasanRevisi: c.alasanRevisi,
          }
        : null,
      alasanTidakDitaksir: ditaksir ? null : c.alasanTidakDitaksir.trim(),
      pembanding: c.nilaiPembanding !== null
        ? `${c.sumberPembanding || "Pembanding"}: ${formatRupiah(c.nilaiPembanding)}`
        : null,
    };
  });

  const assessed = k.komponen.filter((c) => c.keputusan === "ditaksir");
  const finals = assessed.filter((c) => c.nilaiFinal !== null);
  const allFinal = assessed.length > 0 && finals.length === assessed.length;
  const validators = [...new Set(finals.map((c) => c.validatorNama).filter(Boolean))] as string[];
  const lastValidation = finals.map((c) => c.tanggalValidasi).filter(Boolean).sort().at(-1);
  const gap = (reason?: string) => (reason ? ` (${reason})` : "");

  return {
    judul: `${jenisLabel(k.jenisObjek)} · ${k.tanggal}`,
    dataContoh: k.isDummy,
    dibuatPada: dateTime(nowIso),
    ringkasan: [
      row("Status", STATUS_LABEL[k.status] + (k.pendataanBerlanjut ? " · dalam pendataan" : "")),
      row("Tanggal dan jam", k.jam ? `${k.tanggal}, ${k.jam}` : `${k.tanggal}, jam tidak dicatat${gap(k.kolomTidakDiisi.jam)}`),
      row("Alamat", k.alamat || "-"),
      row("Kecamatan", k.kecamatan || "-"),
      row("Koordinat", k.lat !== null && k.lng !== null ? `${k.lat}, ${k.lng}` : `Tidak dicatat${gap(k.kolomTidakDiisi.lat)}`),
      row("Jenis objek", jenisLabel(k.jenisObjek)),
      row("Penyebab", k.penyebab ? penyebabLabel(k.penyebab) : `Belum ditentukan${gap(k.kolomTidakDiisi.penyebab)}`),
      row("Luas terdampak", k.luasTerdampakM2 !== null ? `${formatNumber(k.luasTerdampakM2, 2)} m²` : `Tidak dicatat${gap(k.kolomTidakDiisi.luasTerdampakM2)}`),
      row("Korban", `${k.korbanLuka} luka-luka, ${k.korbanMeninggal} meninggal dunia`),
      row("Aset diselamatkan", k.nilaiAsetDiselamatkan !== null ? formatRupiah(k.nilaiAsetDiselamatkan) : "-"),
      row("Penilai", k.penilai || "-"),
    ],
    // With nothing assessed there is no range to show (never present "unassessed" as Rp 0).
    total: a.total && a.total.jumlahDitaksir > 0 ? a.total.total : null,
    totalFinal: allFinal ? formatRupiah(finals.reduce((s, c) => s + (c.nilaiFinal as number), 0)) : null,
    tidakDitaksir: komponen.filter((c) => !c.ditaksir).map((c) => ({ judul: c.judul, alasan: c.alasanTidakDitaksir ?? "" })),
    komponen,
    foto,
    validasi: validators.length > 0
      ? { status: STATUS_LABEL[k.status], validator: validators.join(", "), tanggal: lastValidation ? dateOnly(lastValidation) : "-" }
      : null,
    catatan: komentar.map((c) => ({ oleh: c.penulisNama, waktu: dateTime(c.waktu), isi: c.isi })),
    referensi: {
      label: ref.versi.label,
      status: ref.versi.status === "tervalidasi" ? "Tervalidasi" : "Perlu divalidasi DPKP",
      sumber: ref.versi.sumber,
    },
    metodologi: METODOLOGI_SINGKAT,
  };
}
