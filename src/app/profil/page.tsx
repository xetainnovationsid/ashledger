import type { Metadata } from "next";
import { ProfilManager } from "@/components/profil-manager";
import { RequireSession } from "@/components/require-role";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Profil saya" };

export default function ProfilPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Akun"
        title="Profil saya"
        description="Lihat dan perbarui identitas, jabatan, dan foto Anda. Setiap perubahan tercatat pada riwayat."
        back="/kejadian"
      />
      <RequireSession>
        <ProfilManager />
      </RequireSession>
    </div>
  );
}
