import type { Metadata } from "next";
import { AuditTable } from "@/components/audit-table";
import { RequireRole } from "@/components/require-role";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Riwayat perubahan" };

export default function AuditPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Tata Kelola · Audit Trail"
        title="Riwayat perubahan"
        description="Setiap perubahan tercatat secara kronologis: siapa, kapan, nilai lama dan baru, serta versi referensi yang berlaku."
        back="/kejadian"
      />
      <RequireRole action="audit.lihat">
        <AuditTable />
      </RequireRole>
    </div>
  );
}
