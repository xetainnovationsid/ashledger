import type { Metadata } from "next";
import { MetodologiView } from "@/components/metodologi-view";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Metodologi" };

export default function MetodologiPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dokumentasi · Metodologi"
        title="Metodologi penilaian"
        description="Rumus, asumsi, dan dasar pedoman di balik setiap angka, agar dasar hitungannya dapat dipahami dan diperiksa."
        back="/"
      />
      <MetodologiView />
    </div>
  );
}
