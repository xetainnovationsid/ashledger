import type { Metadata } from "next";
import { KamusView } from "@/components/kamus-view";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Kamus data" };

export default function KamusPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dokumentasi · Struktur Data"
        title="Kamus data"
        description="Arti setiap kolom yang dicatat Ashledger. Kamus ini dicocokkan otomatis dengan skema database, sehingga tidak ada kolom yang tidak dijelaskan. Kekosongan pada kolom wajib dicatat sebagai keputusan beserta alasannya, bukan dibiarkan hilang."
        back="/"
      />
      <KamusView />
    </div>
  );
}
