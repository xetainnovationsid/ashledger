import type { Metadata } from "next";
import { PanduanView } from "@/components/panduan-view";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Panduan petugas" };

export default function PanduanPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dokumentasi · Panduan Lapangan"
        title="Panduan petugas"
        description="Penilaian dampak tidak memerlukan keahlian teknik sipil: pilih gambaran yang paling sesuai, catat dasarnya, dan biarkan validator meninjau."
        back="/"
      />
      <PanduanView />
    </div>
  );
}
