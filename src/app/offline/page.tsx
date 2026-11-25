import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Tanpa sambungan" };

export default function OfflinePage() {
  return (
    <section className="max-w-xl space-y-4">
      <h1 className="text-3xl font-semibold tracking-tight">Tidak ada sambungan internet</h1>
      <p className="text-muted">
        Halaman yang Anda tuju belum tersimpan di perangkat ini. Data kejadian yang sudah dicatat tetap aman dan dapat
        dilanjutkan dari daftar kejadian. Aplikasi akan mengirimkannya otomatis saat sambungan kembali.
      </p>
      <Link href="/kejadian" className={buttonClass()}>Buka daftar kejadian</Link>
    </section>
  );
}
