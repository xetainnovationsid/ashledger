import type { Metadata } from "next";
import { AuditTable } from "@/components/audit-table";
import { RequireRole } from "@/components/require-role";

export const metadata: Metadata = { title: "Riwayat perubahan" };

export default function AuditPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Riwayat perubahan</h1>
      <p className="text-muted">Setiap perubahan tercatat: siapa, kapan, nilai lama dan baru, serta versi referensi yang berlaku.</p>
      <RequireRole action="audit.lihat">
        <AuditTable />
      </RequireRole>
    </div>
  );
}
