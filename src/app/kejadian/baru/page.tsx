import type { Metadata } from "next";
import { NewDraft } from "@/components/new-draft";
import { RequireRole } from "@/components/require-role";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Penilaian baru" };

export default function BaruPage() {
  return (
    <>
      <PageHeader
        title="Penilaian baru"
        back="/kejadian"
      />
      <RequireRole action="kejadian.buat">
        <NewDraft />
      </RequireRole>
    </>
  );
}
