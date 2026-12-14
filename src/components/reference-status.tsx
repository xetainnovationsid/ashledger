"use client";

import { useActiveReference } from "@/lib/db/hooks";

/** One-line status of the active reference data, worded from its actual status (never claims "contoh" once validated). */
export function ReferenceStatusText() {
  const { versi } = useActiveReference();
  if (versi.status === "tervalidasi") {
    return (
      <>
        <strong className="font-semibold">Status angka referensi:</strong> Harga satuan, faktor depresiasi, dan rentang
        kerusakan untuk bangunan telah divalidasi DPKP. Kendaraan dan objek non-bangunan belum termasuk lingkup
        penilaian saat ini.
      </>
    );
  }
  return (
    <>
      <strong className="font-semibold">Status angka referensi:</strong> Harga satuan, faktor depresiasi, dan rentang
      kerusakan yang ditampilkan merupakan contoh kerja yang berstatus “perlu divalidasi DPKP”, bukan standar atau
      tarif resmi.
    </>
  );
}
