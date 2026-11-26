import type { Metadata } from "next";
import { PanduanView } from "@/components/panduan-view";

export const metadata: Metadata = { title: "Panduan petugas" };

export default function PanduanPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Panduan petugas</h1>
        <p className="max-w-3xl text-lg text-muted">
          Penilaian dampak tidak memerlukan keahlian teknik sipil: pilih gambaran yang paling sesuai, catat dasarnya, dan
          biarkan validator meninjau.
        </p>
      </header>
      <PanduanView />
    </div>
  );
}
