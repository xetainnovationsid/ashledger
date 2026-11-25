import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireRole } from "@/components/require-role";
import { Wizard } from "@/components/wizard/wizard";

export const metadata: Metadata = { title: "Penilaian dampak" };

async function Content({ params }: PageProps<"/kejadian/[id]/ubah">) {
  const { id } = await params;
  return (
    <RequireRole action="kejadian.buat">
      <Wizard id={id} />
    </RequireRole>
  );
}

export default function Page(props: PageProps<"/kejadian/[id]/ubah">) {
  return (
    <Suspense fallback={<p className="text-muted">Memuat…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
