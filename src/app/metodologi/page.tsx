import type { Metadata } from "next";
import { MetodologiView } from "@/components/metodologi-view";

export const metadata: Metadata = { title: "Metodologi" };

export default function MetodologiPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Metodologi penilaian</h1>
        <p className="max-w-3xl text-lg text-muted">
          Rumus, asumsi, dan dasar pedoman di balik setiap angka, agar dasar hitungannya dapat dipahami dan diperiksa.
        </p>
      </header>
      <MetodologiView />
    </div>
  );
}
