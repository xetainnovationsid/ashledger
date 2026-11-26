import type { Metadata } from "next";
import { KamusView } from "@/components/kamus-view";

export const metadata: Metadata = { title: "Kamus data" };

export default function KamusPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Kamus data</h1>
        <p className="max-w-3xl text-lg text-muted">
          Arti setiap kolom yang dicatat Ashledger. Kamus ini dicocokkan otomatis dengan skema database, sehingga tidak
          ada kolom yang tidak dijelaskan. Kekosongan pada kolom wajib dicatat sebagai keputusan beserta alasannya,
          bukan dibiarkan hilang.
        </p>
      </header>
      <KamusView />
    </div>
  );
}
