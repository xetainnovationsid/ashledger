import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireSession } from "@/components/require-role";
import { DetailById } from "@/components/with-id";

export const metadata: Metadata = { title: "Hasil penilaian" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted">Memuat…</p>}>
      <RequireSession>
        <DetailById />
      </RequireSession>
    </Suspense>
  );
}
