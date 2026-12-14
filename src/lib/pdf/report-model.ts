/** Builds the data for the per-incident PDF report. Pure: no rendering, no database access. */
import { assessIncident, KATEGORI_LABEL, verificationOf } from "../calc/assess";
import type { ReferenceData } from "../calc/reference";
import { summarize, type KomponenRingkas } from "../calc/summary";
import type { Range } from "../calc/types";
import type { KejadianLocal, KomentarLocal } from "../db/local";
import { BASIS_LABEL, STATUS_LABEL, jenisLabel, penyebabLabel, formatNumber } from "../labels";
import { formatRupiah } from "../money";

export interface ReportPhoto {
  dataUrl: string;
  keterangan: string;
}

/** Verification block of a published, verifiable record. */
export interface ReportVerifikasi {
  nomor: string;
  url: string;
  qrDataUrl: string;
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
  /** Value before the incident, formatted; null when not assessed. */
  sebelum: string | null;
  sebelumManual: boolean;
  /** Asset saved = value before - loss. */
  selamat: Range | null;
}

/** Figures of a group or of the whole incident. Money is raw (integer rupiah); the document formats it. */
export interface ReportFigures {
  kerugian: Range;
  sebelum: number;
  selamat: Range;
  final: number | null;
  jumlahDitaksir: number;
}

export interface ReportGroup extends ReportFigures {
  label: string;
  komponen: ReportComponent[];
}

export interface ReportModel {
  judul: string;
  dataContoh: boolean;
  dibuatPada: string;
  ringkasan: { label: string; nilai: string }[];
  /** Building and contents (and other) are separate groups, each with a subtotal. */
  kelompok: ReportGroup[];
  /** Sits below the groups; null when nothing was assessed. Indirect losses are not part of it. */
  total: ReportFigures | null;
  tidakDitaksir: { judul: string; alasan: string }[];
  /** Indirect losses (e.g. business interruption): a note only, outside every total. */
  catatanTidakLangsung: string;
  foto: ReportPhoto[];
  validasi: { status: string; validator: string; tanggal: string } | null;
  catatan: { oleh: string; waktu: string; isi: string }[];
  referensi: { label: string; status: string; sumber: string };
  metodologi: string[];
  /** Published verification document: nomor berkas, URL, and QR code data URL. Null if not published. */
  verifikasi: ReportVerifikasi | null;
}

const METODOLOGI_UMUM = [
  "Nilai bangunan = luas terdampak × harga satuan per m² × persentase kerusakan × faktor depresiasi umur.",
  "Nilai isi bangunan, kendaraan, mesin, dan stok = jumlah × nilai pasar per unit × persentase kerusakan, dijumlahkan per item.",
  "Kerusakan dinyatakan dalam pita persentase menurut data referensi. Nilai tengah pita dipakai bila petugas tidak mengisi persentase sendiri; bila diisi, persentase itu menjadi nilai tengah dan batas pita tetap menjadi minimum dan maksimum.",
  "Hasil disajikan sebagai rentang (minimum, nilai tengah, maksimum). Bangunan dan isi dihitung terpisah, masing-masing dengan subtotal, lalu dijumlahkan sebagai total.",
  "Aset diselamatkan = nilai sebelum kejadian dikurangi kerugian, per komponen. Nilai sebelum kejadian dihitung otomatis atau diisi petugas dari dokumen pendukung.",
  "Kerugian tidak langsung (misalnya gangguan usaha) hanya dicatat sebagai keterangan dan tidak dihitung dalam angka mana pun.",
  "Komponen yang sengaja tidak ditaksir dicatat bersama alasannya dan tidak dihitung sebagai nol.",
  "Nilai final ditetapkan validator yang berbeda dari penilai; validator dan tanggal validasi dicatat.",
];

/** The last point depends on the status of the reference version used: it must not call validated numbers "not official". */
const CATATAN_REFERENSI_BELUM =
  "Harga satuan, faktor depresiasi, dan rentang kerusakan berasal dari data referensi yang dapat diubah admin dan berstatus perlu divalidasi DPKP sampai ditandai tervalidasi. Angka tersebut bukan tarif atau standar resmi.";
const CATATAN_REFERENSI_SUDAH =
  "Harga satuan, faktor depresiasi, dan rentang kerusakan berasal dari data referensi yang telah ditandai tervalidasi di sistem. Sumber dan versinya tercantum di bawah; perubahan angka dibuat sebagai versi baru dan tercatat dalam riwayat perubahan.";

export const metodologiSingkat = (referensiTervalidasi: boolean): string[] => [
  ...METODOLOGI_UMUM,
  referensiTervalidasi ? CATATAN_REFERENSI_SUDAH : CATATAN_REFERENSI_BELUM,
];

const dateTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
const dateOnly = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" });

export function buildReportModel(
  k: KejadianLocal,
  ref: ReferenceData,
  foto: ReportPhoto[],
  komentar: KomentarLocal[],
  nowIso: string,
  verifikasi: ReportVerifikasi | null = null,
): ReportModel {
  if (k.status === "draft") throw new Error("Laporan PDF tersedia setelah kejadian diajukan.");
  const a = assessIncident(k.jenisObjek, k.komponen, ref);
  const row = (label: string, nilai: string) => ({ label, nilai });

  const ringkasan = summarize(k.komponen, a.perKomponen);
  const ringkasById = new Map<string, KomponenRingkas>(ringkasan.kelompok.flatMap((g) => g.komponen).map((x) => [x.id, x]));

  const komponenById = new Map<string, ReportComponent>(k.komponen.map((c) => {
    const r = a.perKomponen[c.id]?.result;
    const ditaksir = c.keputusan === "ditaksir";
    const sum = ringkasById.get(c.id);
    return [c.id, {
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
      sebelum: ditaksir && sum?.sebelum !== null && sum?.sebelum !== undefined ? formatRupiah(sum.sebelum) : null,
      sebelumManual: sum?.sebelumManual ?? false,
      selamat: sum?.selamat ?? null,
    } satisfies ReportComponent];
  }));
  const figures = (s: { kerugian: Range; sebelum: number; selamat: Range; final: number | null; jumlahDitaksir: number }): ReportFigures => ({
    kerugian: s.kerugian, sebelum: s.sebelum, selamat: s.selamat, final: s.final, jumlahDitaksir: s.jumlahDitaksir,
  });
  const kelompok: ReportGroup[] = ringkasan.kelompok.map((g) => ({
    label: g.label,
    ...figures(g),
    komponen: g.komponen.map((x) => komponenById.get(x.id) as ReportComponent),
  }));
  const komponen = [...komponenById.values()];

  const assessed = k.komponen.filter((c) => c.keputusan === "ditaksir");
  const finals = assessed.filter((c) => c.nilaiFinal !== null);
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
      row("Kelurahan", k.kelurahan || "-"),
      row("Koordinat", k.lat !== null && k.lng !== null ? `${k.lat}, ${k.lng}` : `Tidak dicatat${gap(k.kolomTidakDiisi.lat)}`),
      row("Jenis objek", jenisLabel(k.jenisObjek)),
      row("Penyebab", k.penyebab ? penyebabLabel(k.penyebab) : `Belum ditentukan${gap(k.kolomTidakDiisi.penyebab)}`),
      row("Luas terdampak", k.luasTerdampakM2 !== null ? `${formatNumber(k.luasTerdampakM2, 2)} m²` : `Tidak dicatat${gap(k.kolomTidakDiisi.luasTerdampakM2)}`),
      row("Korban", `${k.korbanLuka} luka-luka, ${k.korbanMeninggal} meninggal dunia`),
      row("Penilai", k.penilai || "-"),
    ],
    // With nothing assessed there is no range to show (never present "unassessed" as Rp 0).
    total: ringkasan.total.jumlahDitaksir > 0 ? figures(ringkasan.total) : null,
    tidakDitaksir: komponen.filter((c) => !c.ditaksir).map((c) => ({ judul: c.judul, alasan: c.alasanTidakDitaksir ?? "" })),
    kelompok,
    catatanTidakLangsung: k.catatanTidakLangsung.trim(),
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
    metodologi: metodologiSingkat(ref.versi.status === "tervalidasi"),
    verifikasi,
  };
}

/** Splits text into fixed-width lines so a long URL can be printed without overflowing the page. */
export function pecahBaris(teks: string, panjang: number): string[] {
  if (!(panjang > 0)) throw new Error("panjang harus lebih dari 0");
  const baris: string[] = [];
  for (let i = 0; i < teks.length; i += panjang) baris.push(teks.slice(i, i + panjang));
  return baris;
}
