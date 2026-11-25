import type { Metadata } from "next";
import { KejadianList } from "@/components/kejadian-list";
import { RequireSession } from "@/components/require-role";

export const metadata: Metadata = { title: "Kejadian" };

export default function KejadianPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Kejadian</h1>
      <p className="text-muted">Daftar kejadian yang tersimpan di perangkat ini. Pengisian dapat dilanjutkan tanpa sinyal.</p>
      <RequireSession>
        <KejadianList />
      </RequireSession>
    </div>
  );
}
