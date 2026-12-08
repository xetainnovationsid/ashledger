import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireRole } from "@/components/require-role";
import { PageHeader } from "@/components/ui";
import { ReferensiEditorById } from "@/components/with-id";

export const metadata: Metadata = { title: "Versi referensi" };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Versi referensi"
        back="/admin/referensi"
      />
      <Suspense fallback={<p className="text-muted">Memuat…</p>}>
        <RequireRole action="referensi.ubah">
          <ReferensiEditorById />
        </RequireRole>
      </Suspense>
    </div>
  );
}
