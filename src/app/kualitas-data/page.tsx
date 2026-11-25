import type { Metadata } from "next";
import { KualitasDashboard } from "@/components/dashboard/kualitas";
import { RequireRole } from "@/components/require-role";

export const metadata: Metadata = { title: "Kualitas data" };

export default function KualitasPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Kualitas data</h1>
      <RequireRole action="dashboard.lihat">
        <KualitasDashboard />
      </RequireRole>
    </div>
  );
}
