import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifikasiClient } from "@/components/verifikasi/verifikasi-client";

export const metadata: Metadata = {
  title: "Verifikasi berkas",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return (
    <>
      <Suspense fallback={<p className="text-muted">Memuat…</p>}>
        <VerifikasiClient />
      </Suspense>
    </>
  );
}
