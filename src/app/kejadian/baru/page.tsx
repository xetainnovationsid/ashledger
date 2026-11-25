import type { Metadata } from "next";
import { NewDraft } from "@/components/new-draft";
import { RequireRole } from "@/components/require-role";

export const metadata: Metadata = { title: "Penilaian baru" };

export default function BaruPage() {
  return (
    <RequireRole action="kejadian.buat">
      <NewDraft />
    </RequireRole>
  );
}
