import type { Metadata } from "next";
import { Suspense } from "react";
import { ReferensiEditor } from "@/components/referensi-editor";
import { RequireRole } from "@/components/require-role";

export const metadata: Metadata = { title: "Versi referensi" };

async function Content({ params }: PageProps<"/admin/referensi/[id]">) {
  const { id } = await params;
  return (
    <RequireRole action="referensi.ubah">
      <ReferensiEditor id={id} />
    </RequireRole>
  );
}

export default function Page(props: PageProps<"/admin/referensi/[id]">) {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Versi referensi</h1>
      <Suspense fallback={<p className="text-muted">Memuat…</p>}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
