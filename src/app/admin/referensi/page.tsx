import type { Metadata } from "next";
import { ReferensiList } from "@/components/referensi-list";
import { RequireRole } from "@/components/require-role";

export const metadata: Metadata = { title: "Data referensi" };

export default function ReferensiPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Data referensi dan aturan</h1>
      <RequireRole action="referensi.ubah">
        <ReferensiList />
      </RequireRole>
    </div>
  );
}
