import type { Metadata } from "next";
import { MetodologiView } from "@/components/metodologi-view";

export const metadata: Metadata = { title: "Metodologi" };

export default function MetodologiPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-border/70 pb-6">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Metodologi penilaian</h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted sm:text-lg">
          Rumus, asumsi, dan dasar pedoman di balik setiap angka, agar dasar hitungannya dapat dipahami dan diperiksa.
        </p>
      </header>
      <MetodologiView />
    </div>
  );
}
