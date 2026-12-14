"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { KejadianDetail } from "@/components/kejadian-detail";
import { ReferensiEditor } from "@/components/referensi-editor";
import { Wizard } from "@/components/wizard/wizard";

function MissingId({ backHref, message = "Alamat ini tidak memuat nomor kejadian." }: { backHref: string; message?: string }) {
  return (
    <div className="space-y-4">
      <p>{message}</p>
      <Link href={backHref} className={buttonClass("secondary")}>Kembali ke daftar</Link>
    </div>
  );
}

/** Page bodies that take the record id from ?id= (see lib/routes.ts). Must sit inside a Suspense boundary. */
export function DetailById() {
  const id = useSearchParams().get("id");
  return id ? <KejadianDetail id={id} /> : <MissingId backHref="/kejadian" />;
}

export function WizardById() {
  const id = useSearchParams().get("id");
  return id ? <Wizard id={id} /> : <MissingId backHref="/kejadian" />;
}

export function ReferensiEditorById() {
  const id = useSearchParams().get("id");
  return id ? <ReferensiEditor id={id} /> : <MissingId backHref="/admin/referensi" message="Alamat ini tidak memuat versi referensi." />;
}
