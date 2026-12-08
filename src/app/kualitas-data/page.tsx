import type { Metadata } from "next";
import Link from "next/link";
import { KualitasDashboard } from "@/components/dashboard/kualitas";
import { RequireRole } from "@/components/require-role";
import { buttonClass, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Kualitas data" };

export default function KualitasPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dashboard · Kualitas Data"
        title="Kualitas data"
        description="Gambaran kelengkapan kolom, pencatatan basis penilaian, dan keterlacakan revisi nilai pada kejadian yang sudah diajukan."
        actions={
          <>
            <Link href="/dashboard" className={buttonClass("secondary", "sm")}>
              Rekap kerugian
            </Link>
            <Link href="/kejadian" className={buttonClass("secondary", "sm")}>
              Daftar kejadian
            </Link>
          </>
        }
      />
      <RequireRole action="dashboard.lihat">
        <KualitasDashboard />
      </RequireRole>
    </div>
  );
}
