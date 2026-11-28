import type { Metadata } from "next";
import { PanduanView } from "@/components/panduan-view";

export const metadata: Metadata = { title: "Panduan petugas" };

export default function PanduanPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-border/70 pb-6">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Panduan petugas</h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted sm:text-lg">
          Penilaian dampak tidak memerlukan keahlian teknik sipil: pilih gambaran yang paling sesuai, catat dasarnya, dan
          biarkan validator meninjau.
        </p>
      </header>
      <PanduanView />
    </div>
  );
}
