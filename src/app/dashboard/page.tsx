import type { Metadata } from "next";
import { RekapDashboard } from "@/components/dashboard/rekap";
import { RequireRole } from "@/components/require-role";

export const metadata: Metadata = { title: "Rekap" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Rekap kerugian</h1>
      <RequireRole action="dashboard.lihat">
        <RekapDashboard />
      </RequireRole>
    </div>
  );
}
