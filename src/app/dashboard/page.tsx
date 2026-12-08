import type { Metadata } from "next";
import Link from "next/link";
import { RekapDashboard } from "@/components/dashboard/rekap";
import { RequireRole } from "@/components/require-role";
import { buttonClass, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Rekap" };

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dashboard · Rekapitulasi"
        title="Rekap kerugian"
        description="Ringkasan nilai kerugian tervalidasi, taksiran awal, dan distribusi kejadian berdasarkan catatan yang telah diajukan."
        actions={
          <>
            <Link href="/kejadian" className={buttonClass("secondary", "sm")}>
              Daftar kejadian
            </Link>
            <Link href="/kualitas-data" className={buttonClass("secondary", "sm")}>
              Kualitas data
            </Link>
          </>
        }
      />
      <RequireRole action="dashboard.lihat">
        <RekapDashboard />
      </RequireRole>
    </div>
  );
}
