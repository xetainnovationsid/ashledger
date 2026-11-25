import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireRole } from "@/components/require-role";
import { ReferensiEditorById } from "@/components/with-id";

export const metadata: Metadata = { title: "Versi referensi" };

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Versi referensi</h1>
      <Suspense fallback={<p className="text-muted">Memuat…</p>}>
        <RequireRole action="referensi.ubah">
          <ReferensiEditorById />
        </RequireRole>
      </Suspense>
    </div>
  );
}
