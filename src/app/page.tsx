import Link from "next/link";
import { HomeActions } from "@/components/home-actions";

const POINTS = [
  { judul: "Dasar yang tercatat", isi: "Setiap nilai memuat basis penilaian, penilai, validator, dan tanggal validasi, sehingga dapat dipertanggungjawabkan.", href: "/metodologi", tautan: "Baca metodologi" },
  { judul: "Hasil berupa rentang", isi: "Minimum, nilai tengah, dan maksimum dengan rumus yang terbuka, bukan satu angka tanpa dasar.", href: "/metodologi", tautan: "Lihat rumus" },
  { judul: "Kosong bukan hilang", isi: "Bagian yang tidak dapat diisi atau tidak ditaksir dicatat sebagai keputusan beserta alasannya.", href: "/kamus-data", tautan: "Lihat kamus data" },
  { judul: "Dapat dipakai di lapangan", isi: "Isian tersimpan di perangkat tanpa sinyal dan dikirim otomatis saat tersambung.", href: "/panduan", tautan: "Panduan petugas" },
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="max-w-3xl space-y-4">
        <p className="text-sm font-medium text-primary">DPKP Kota Surabaya</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Penilaian dampak kebakaran</h1>
        <p className="text-lg text-muted">
          Ashledger membantu petugas investigasi mencatat, menilai, dan memvalidasi kerugian materiil secara terstandar,
          objektif, dan dapat dipertanggungjawabkan. Penilaian yang terdokumentasi juga membantu pemilik terdampak untuk
          klaim asuransi dan bantuan pemulihan.
        </p>
        <HomeActions />
      </section>

      <section aria-labelledby="prinsip" className="space-y-4">
        <h2 id="prinsip" className="text-xl font-semibold">Cara kerja</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {POINTS.map((p) => (
            <li key={p.judul} className="rounded-lg border border-border bg-surface p-4">
              <h3 className="font-semibold">{p.judul}</h3>
              <p className="mt-1 text-muted">{p.isi}</p>
              <Link href={p.href} className="mt-2 inline-block min-h-10 py-2 text-primary underline underline-offset-2">{p.tautan}</Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="max-w-3xl rounded-lg bg-notice-bg p-4 text-notice-fg">
        Angka referensi (harga satuan, faktor depresiasi, rentang kerusakan) adalah contoh kerja yang berstatus “perlu
        divalidasi DPKP”, bukan standar atau tarif resmi.
      </p>
    </div>
  );
}
