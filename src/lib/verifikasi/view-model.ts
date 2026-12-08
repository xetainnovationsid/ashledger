/** Pure functions to map RPC result to display viewmodel. */
import { formatRupiah } from "../money";

export type VerificationStatus = "tidak_ditemukan" | "tidak_dapat_diverifikasi" | "dibatalkan" | "aktif_sesuai" | "aktif_berubah";

export interface VerificationViewModel {
  status: VerificationStatus;
  nomorBerkas: string | null;
  statusLabel: string;
  keterangan: string;
  diterbitkanPada: string | null;
  tanggalValidasi: string | null;
  peranValidator: string | null;
  hashCocok: boolean | null;
  tampilNilai: boolean;
  nilaiMin: string | null;
  nilaiFinal: string | null;
  nilaiMax: string | null;
}

export interface RpcResult {
  nomor_berkas: string | null;
  status: string | null;
  diterbitkan_pada: string | null;
  tanggal_validasi: string | null;
  peran_validator: string | null;
  hash_cocok: boolean | null;
  total_nilai_min: number | null;
  total_nilai_final: number | null;
  total_nilai_max: number | null;
}

const STATUS_LABEL_MAP: Record<VerificationStatus, string> = {
  tidak_ditemukan: "Dokumen tidak ditemukan",
  tidak_dapat_diverifikasi: "Status dokumen tidak dikenali. Hubungi DPKP.",
  dibatalkan: "Dokumen dibatalkan",
  aktif_sesuai: "Dokumen valid (data tidak berubah)",
  aktif_berubah: "Dokumen tidak cocok (data telah diubah)",
};

const STATUS_KETERANGAN_MAP: Record<VerificationStatus, string> = {
  tidak_ditemukan: "Tautan atau kode tidak dikenali. Periksa kembali kode QR pada dokumen.",
  tidak_dapat_diverifikasi: "Hubungi DPKP untuk memastikan keaslian dokumen.",
  dibatalkan: "Berkas ini sudah dibatalkan dan tidak berlaku. Mintalah berkas terbaru dari DPKP.",
  aktif_sesuai: "Berkas ini sesuai dengan data yang divalidasi saat diterbitkan.",
  aktif_berubah: "Berkas ini tidak lagi sesuai dengan data tervalidasi. Mintalah berkas terbaru dari DPKP.",
};

export function toViewModel(row: RpcResult | null): VerificationViewModel {
  if (!row || row.status === "tidak_ditemukan") {
    return {
      status: "tidak_ditemukan",
      nomorBerkas: null,
      statusLabel: STATUS_LABEL_MAP.tidak_ditemukan,
      keterangan: STATUS_KETERANGAN_MAP.tidak_ditemukan,
      diterbitkanPada: null,
      tanggalValidasi: null,
      peranValidator: null,
      hashCocok: null,
      tampilNilai: false,
      nilaiMin: null,
      nilaiFinal: null,
      nilaiMax: null,
    };
  }

  if (row.status === "dibatalkan") {
    return {
      status: "dibatalkan",
      nomorBerkas: row.nomor_berkas,
      statusLabel: STATUS_LABEL_MAP.dibatalkan,
      keterangan: STATUS_KETERANGAN_MAP.dibatalkan,
      diterbitkanPada: row.diterbitkan_pada ? formatDate(row.diterbitkan_pada) : null,
      tanggalValidasi: row.tanggal_validasi ? formatDate(row.tanggal_validasi) : null,
      peranValidator: row.peran_validator,
      hashCocok: row.hash_cocok,
      tampilNilai: false,
      nilaiMin: null,
      nilaiFinal: null,
      nilaiMax: null,
    };
  }

  if (row.status !== "aktif") {
    return {
      status: "tidak_dapat_diverifikasi",
      nomorBerkas: row.nomor_berkas,
      statusLabel: STATUS_LABEL_MAP.tidak_dapat_diverifikasi,
      keterangan: STATUS_KETERANGAN_MAP.tidak_dapat_diverifikasi,
      diterbitkanPada: row.diterbitkan_pada ? formatDate(row.diterbitkan_pada) : null,
      tanggalValidasi: row.tanggal_validasi ? formatDate(row.tanggal_validasi) : null,
      peranValidator: row.peran_validator,
      hashCocok: row.hash_cocok,
      tampilNilai: false,
      nilaiMin: null,
      nilaiFinal: null,
      nilaiMax: null,
    };
  }

  const isHashValid = row.hash_cocok === true;
  const displayStatus = isHashValid ? "aktif_sesuai" : "aktif_berubah";

  const tampilNilai =
    displayStatus === "aktif_sesuai" &&
    row.total_nilai_min !== null && row.total_nilai_final !== null && row.total_nilai_max !== null;

  return {
    status: displayStatus,
    nomorBerkas: row.nomor_berkas,
    statusLabel: STATUS_LABEL_MAP[displayStatus],
    keterangan: STATUS_KETERANGAN_MAP[displayStatus],
    diterbitkanPada: row.diterbitkan_pada ? formatDate(row.diterbitkan_pada) : null,
    tanggalValidasi: row.tanggal_validasi ? formatDate(row.tanggal_validasi) : null,
    peranValidator: row.peran_validator,
    hashCocok: row.hash_cocok,
    tampilNilai,
    nilaiMin: tampilNilai && row.total_nilai_min !== null ? formatRupiah(row.total_nilai_min) : null,
    nilaiFinal: tampilNilai && row.total_nilai_final !== null ? formatRupiah(row.total_nilai_final) : null,
    nilaiMax: tampilNilai && row.total_nilai_max !== null ? formatRupiah(row.total_nilai_max) : null,
  };
}

/** Format ISO timestamp to Indonesian date and time string (e.g. "8 Desember 2026 19.45 WIB"). Returns null if invalid. */
function formatDate(iso: string): string | null {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    const formatted = d.toLocaleString("id-ID", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    });
    return `${formatted} WIB`;
  } catch {
    return null;
  }
}
