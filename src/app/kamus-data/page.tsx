import type { Metadata } from "next";
import { KamusView } from "@/components/kamus-view";

export const metadata: Metadata = { title: "Kamus data" };

export default function KamusPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-border/70 pb-6">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Kamus data</h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted sm:text-lg">
          Arti setiap kolom yang dicatat Ashledger. Kamus ini dicocokkan otomatis dengan skema database, sehingga tidak
          ada kolom yang tidak dijelaskan. Kekosongan pada kolom wajib dicatat sebagai keputusan beserta alasannya,
          bukan dibiarkan hilang.
        </p>
      </header>
      <KamusView />
    </div>
  );
}
