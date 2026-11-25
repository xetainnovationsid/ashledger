import Link from "next/link";

export default function Home() {
  return (
    <section className="max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">Penilaian dampak kebakaran</h1>
      <p className="mt-3 text-lg text-muted">
        Ashledger membantu petugas investigasi DPKP Kota Surabaya mencatat, menilai, dan memvalidasi kerugian materiil
        secara terstandar, dengan basis penilaian dan validator yang selalu tercatat.
      </p>
      <p className="mt-6">
        <Link
          href="/kondisi-saat-ini"
          className="inline-flex min-h-12 items-center rounded-lg bg-primary px-5 text-base font-medium text-primary-foreground"
        >
          Lihat kondisi saat ini
        </Link>
      </p>
    </section>
  );
}
