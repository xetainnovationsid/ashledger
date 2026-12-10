import type { Metadata } from "next";
import { RequireRole } from "@/components/require-role";
import { PageHeader } from "@/components/ui";
import { ValidasiQueue } from "@/components/validasi-queue";

export const metadata: Metadata = { title: "Validasi" };

export default function ValidasiPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operasional · Validasi Penilaian"
        title="Validasi"
        description="Tinjau nilai yang diajukan petugas, periksa dasar perhitungan, tetapkan nilai final, lalu validasi atau kembalikan dengan komentar."
        back="/kejadian"
      />
      <RequireRole action="validasi.tinjau">
        <ValidasiQueue />
      </RequireRole>
    </div>
  );
}
