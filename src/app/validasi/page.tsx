import type { Metadata } from "next";
import { RequireRole } from "@/components/require-role";
import { ValidasiQueue } from "@/components/validasi-queue";

export const metadata: Metadata = { title: "Validasi" };

export default function ValidasiPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Validasi</h1>
      <p className="text-muted">Tinjau nilai yang diajukan petugas, tetapkan nilai final, lalu validasi atau kembalikan dengan komentar.</p>
      <RequireRole action="validasi.tinjau">
        <ValidasiQueue />
      </RequireRole>
    </div>
  );
}
