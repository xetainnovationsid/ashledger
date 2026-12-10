import type { Metadata } from "next";
import Link from "next/link";
import { PenggunaManager } from "@/components/pengguna-manager";
import { RequireRole } from "@/components/require-role";
import { buttonClass, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Manajemen pengguna" };

export default function PenggunaPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System Admin · Akses & Pengguna"
        title="Manajemen pengguna"
        description="Lihat daftar akun terdaftar, aktivitas login terakhir, dan atur peran pengguna secara aman."
        back="/kejadian"
        actions={
          <Link href="/admin/referensi" className={buttonClass("secondary", "sm")}>
            Data referensi
          </Link>
        }
      />
      <RequireRole action="pengguna.kelola">
        <PenggunaManager />
      </RequireRole>
    </div>
  );
}
