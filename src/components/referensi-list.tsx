"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, Field, inputClass } from "@/components/ui";
import { useActor } from "@/lib/db/hooks";
import { referensiUrl } from "@/lib/routes";
import { db, WorkflowError } from "@/lib/db/local";
import { createVersionFrom } from "@/lib/db/reference-store";

export function ReferensiList() {
  const router = useRouter();
  const { actor } = useActor();
  const versions = useLiveQuery(() => db().refVersi.toArray(), [], null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (versions === null || !actor) return <p className="text-muted">Memuat…</p>;
  const active = versions.find((v) => v.aktif);
  const sorted = [...versions].sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));

  return (
    <div className="space-y-6">
      <div role="note" className="rounded-lg bg-notice-bg p-3 text-notice-fg">
        Semua angka referensi adalah contoh kerja dan berstatus “perlu divalidasi DPKP” sampai ditandai tervalidasi
        beserta sumbernya. Ashledger tidak mengklaim standar atau tarif resmi apa pun.
      </div>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Buat versi baru</h2>
        <p className="text-sm text-muted">Versi yang sudah diaktifkan terkunci. Untuk mengubah nilai, buat salinan versi aktif lalu aktifkan setelah diperiksa.</p>
        <Field label="Label versi" htmlFor="label" error={error ?? undefined}>
          <input id="label" className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Contoh: Revisi harga satuan 2026" />
        </Field>
        <Button
          disabled={!active}
          onClick={async () => {
            setError(null);
            try {
              const id = await createVersionFrom((active as NonNullable<typeof active>).id, label, actor);
              router.push(referensiUrl(id));
            } catch (e) {
              setError(e instanceof WorkflowError ? e.message : "Versi belum dapat dibuat.");
            }
          }}
        >
          Salin dari versi aktif
        </Button>
      </Card>

      <ul className="space-y-3">
        {sorted.map((v) => (
          <li key={v.id}>
            <Link href={referensiUrl(v.id)} className="block min-h-12 rounded-lg border border-border bg-surface p-4 hover:bg-background">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{v.label}</span>
                {v.aktif ? <Badge tone="info">Aktif</Badge> : null}
                {v.terkunci ? <Badge>Terkunci</Badge> : <Badge tone="notice">Draf</Badge>}
                <Badge tone={v.status === "tervalidasi" ? "info" : "notice"}>{v.status === "tervalidasi" ? "Tervalidasi" : "Perlu divalidasi DPKP"}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted">{v.sumber || "Sumber belum diisi"}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
