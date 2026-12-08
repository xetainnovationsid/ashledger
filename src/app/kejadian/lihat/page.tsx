import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireSession } from "@/components/require-role";
import { PageHeader } from "@/components/ui";
import { DetailById } from "@/components/with-id";

export const metadata: Metadata = { title: "Hasil penilaian" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Hasil penilaian"
        back="/kejadian"
      />
      <Suspense fallback={<p className="text-muted">Memuat…</p>}>
        <RequireSession>
          <DetailById />
        </RequireSession>
      </Suspense>
    </>
  );
}
