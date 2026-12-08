import type { Metadata } from "next";
import { KejadianList } from "@/components/kejadian-list";
import { RequireSession } from "@/components/require-role";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Kejadian" };

export default function KejadianPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operasional · Data Kejadian"
        title="Kejadian"
        description="Daftar kejadian yang tersimpan di perangkat ini. Pengisian dapat dilanjutkan tanpa sinyal dan disinkronkan otomatis saat tersambung."
      />
      <RequireSession>
        <KejadianList />
      </RequireSession>
    </div>
  );
}
