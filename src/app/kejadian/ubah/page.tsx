import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireRole } from "@/components/require-role";
import { WizardById } from "@/components/with-id";

export const metadata: Metadata = { title: "Penilaian dampak" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted">Memuat…</p>}>
      <RequireRole action="kejadian.buat">
        <WizardById />
      </RequireRole>
    </Suspense>
  );
}
