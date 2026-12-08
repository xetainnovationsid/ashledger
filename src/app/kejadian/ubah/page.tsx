import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireRole } from "@/components/require-role";
import { PageHeader } from "@/components/ui";
import { WizardById } from "@/components/with-id";

export const metadata: Metadata = { title: "Penilaian dampak" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Penilaian dampak"
        back="/kejadian"
      />
      <Suspense fallback={<p className="text-muted">Memuat…</p>}>
        <RequireRole action="kejadian.buat">
          <WizardById />
        </RequireRole>
      </Suspense>
    </>
  );
}
