import type { Metadata } from "next";
import { Suspense } from "react";
import { KejadianDetail } from "@/components/kejadian-detail";
import { RequireSession } from "@/components/require-role";

export const metadata: Metadata = { title: "Hasil penilaian" };

async function Content({ params }: PageProps<"/kejadian/[id]">) {
  const { id } = await params;
  return (
    <RequireSession>
      <KejadianDetail id={id} />
    </RequireSession>
  );
}

export default function Page(props: PageProps<"/kejadian/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">Memuat…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
