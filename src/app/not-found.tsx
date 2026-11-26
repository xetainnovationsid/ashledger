import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <section className="max-w-xl space-y-4">
      <h1 className="text-3xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="text-muted">Alamat yang Anda buka tidak tersedia. Data yang sudah dicatat tidak terpengaruh.</p>
      <Link href="/" className={buttonClass()}>Kembali ke beranda</Link>
    </section>
  );
}
