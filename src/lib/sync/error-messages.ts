import { describeMasalah } from "../calc/closure";

/**
 * Translates technical sync/conflict messages into plain, everyday Indonesian
 * so field officers and non-technical users immediately understand what happened and what to do.
 */

export function humanizeSyncError(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) {
    return "Data ini sempat diubah di dua tempat sekaligus. Buka data ini lalu pilih versi mana yang mau dipakai.";
  }

  const msg = raw.trim();
  const lower = msg.toLowerCase();

  if (lower.startsWith("tutup_ditolak:") || lower.startsWith("validasi_ditolak:")) {
    const isClose = lower.startsWith("tutup_ditolak:");
    const rawCodes = msg.slice(msg.indexOf(":") + 1).split(",").map((s) => s.trim()).filter(Boolean);
    const details = rawCodes.map(describeMasalah).join(" ");
    return `${isClose ? "Belum bisa ditutup" : "Belum bisa divalidasi"}: ${details}`;
  }

  if (lower.includes("record_sudah_ditutup")) {
    return "Kejadian ini sudah ditutup di pusat, sehingga perubahan dari perangkat ini tidak dapat dikirim lagi.";
  }

  if (lower.includes("peran_tidak_diizinkan")) {
    return "Akun ini tidak memiliki izin untuk melakukan tindakan tersebut di pusat.";
  }

  if (lower.includes("transisi_status_tidak_valid")) {
    return "Perubahan status tidak sesuai alur karena status data di pusat sudah berubah lebih dulu.";
  }

  if (lower.includes("komentar_pengembalian_wajib")) {
    return "Catatan alasan pengembalian wajib diisi sebelum mengembalikan data ke petugas.";
  }

  if (lower.includes("validator_sama_dengan_penilai") || lower.includes("komponen_validator_bukan_penilai")) {
    return "Penilai dan validator harus berbeda akun (kecuali System Admin).";
  }

  if (lower.includes("diubah orang lain di server") || lower.includes("serverchanged")) {
    return "Data ini sudah lebih dulu diubah oleh petugas atau validator lain di pusat, sementara di HP/laptop ini juga ada perubahan yang belum terkirim.";
  }

  if (lower.includes("berubah di server dan juga di perangkat") || lower.includes("bothchanged")) {
    return "Data yang sama diubah di dua tempat (di HP/laptop ini dan di pusat). Sistem tidak menimpa otomatis supaya tidak ada data yang hilang.";
  }

  if (lower.includes("draft_revision_conflict") || (lower.includes("revisi") && lower.includes("perangkat"))) {
    return "Draf ini sempat dibuka dan disimpan dari perangkat atau tab lain, jadi urutannya tidak sama lagi dengan yang ada di HP/laptop ini.";
  }

  if (lower.includes("status di server")) {
    return `${msg} Buka data ini untuk menyamakan statusnya.`;
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("network error") ||
    lower.includes("timeout") ||
    lower.includes("err_internet")
  ) {
    return "Koneksi internet sedang terputus atau tidak stabil. Data tetap aman di perangkat ini dan akan dikirim ulang saat sinyal kembali.";
  }

  if (
    lower.includes("jwt") ||
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("row-level security") ||
    lower.includes("permission denied") ||
    lower.includes("not authorized")
  ) {
    return "Sesi masuk sudah habis atau akun ini tidak punya izin mengubah data tersebut. Coba keluar lalu masuk lagi.";
  }

  if (lower.includes("violates") || lower.includes("constraint") || lower.includes("invalid input")) {
    return `Ada isian data yang belum sesuai aturan sistem (${msg}). Buka datanya dan periksa kembali kolom yang diisi.`;
  }

  return msg;
}
