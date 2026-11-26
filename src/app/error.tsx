"use client";

import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="max-w-xl space-y-4" role="alert">
      <h1 className="text-3xl font-semibold tracking-tight">Terjadi kendala</h1>
      <p className="text-muted">
        Halaman ini belum dapat ditampilkan. Data yang sudah dicatat tersimpan di perangkat dan tidak hilang. Coba muat ulang.
      </p>
      <Button onClick={reset}>Coba lagi</Button>
    </section>
  );
}
