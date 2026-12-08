import type { Metadata } from "next";
import { DemoDataCard } from "@/components/demo-data-card";
import { ReferensiList } from "@/components/referensi-list";
import { RequireRole } from "@/components/require-role";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Data referensi" };

export default function ReferensiPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administrasi · Data Referensi"
        title="Data referensi dan aturan"
        description="Kelola versi harga satuan bangunan, faktor depresiasi umur, pita persentase kerusakan, dan aturan kewajiban taksiran."
        back="/admin/pengguna"
      />
      <RequireRole action="referensi.ubah">
        <div className="space-y-6">
          <ReferensiList />
          <DemoDataCard />
        </div>
      </RequireRole>
    </div>
  );
}
