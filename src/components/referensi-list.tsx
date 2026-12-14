"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, CopyPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Badge, Button, Card, CardHeader, Field, inputClass } from "@/components/ui";
import { useActor } from "@/lib/db/hooks";
import { db, WorkflowError } from "@/lib/db/local";
import { createVersionFrom } from "@/lib/db/reference-store";
import { cleanVersionLabel } from "@/lib/labels";
import { referensiUrl } from "@/lib/routes";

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
      <Alert tone="notice" title="Status angka referensi">
        {active?.status === "tervalidasi"
          ? "Versi aktif sudah ditandai tervalidasi DPKP untuk lingkup bangunan; kendaraan dan objek non-bangunan belum termasuk lingkup. Versi lain dan harga tanah tetap berstatus “perlu divalidasi DPKP” sampai ditandai tervalidasi beserta sumbernya."
          : "Semua angka referensi adalah contoh kerja dan berstatus “perlu divalidasi DPKP” sampai ditandai tervalidasi beserta sumbernya. Ashledger tidak mengklaim standar atau tarif resmi apa pun."}
      </Alert>

      <Card className="space-y-4">
        <CardHeader
          eyebrow="Versi Baru"
          title="Buat versi referensi baru"
          description="Versi yang sudah diaktifkan terkunci. Untuk mengubah nilai, buat salinan versi aktif lalu aktifkan setelah diperiksa."
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Label versi" htmlFor="label" error={error ?? undefined}>
              <input
                id="label"
                className={inputClass}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Contoh: Revisi harga satuan 2026"
              />
            </Field>
          </div>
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
            <CopyPlus className="size-4" aria-hidden="true" />
            <span>Salin dari versi aktif</span>
          </Button>
        </div>
      </Card>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 border-b border-border/80 pb-2">
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-foreground">Daftar versi referensi</h2>
          <Badge tone="neutral">{sorted.length} versi</Badge>
        </div>
        <ul className="divide-y divide-border/80 rounded-xl border border-border/85 bg-surface/95">
          {sorted.map((v) => (
            <li key={v.id}>
              <Link
                href={referensiUrl(v.id)}
                className="group flex min-h-16 items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-surface-elevated/70"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{cleanVersionLabel(v.label)}</span>
                    {v.aktif ? <Badge tone="info">Aktif</Badge> : null}
                    {v.terkunci ? <Badge tone="neutral">Terkunci</Badge> : <Badge tone="notice">Draf</Badge>}
                    <Badge tone={v.status === "tervalidasi" ? "success" : "notice"}>
                      {v.status === "tervalidasi" ? "Tervalidasi" : "Perlu divalidasi DPKP"}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted">{v.sumber || "Sumber belum diisi"}</p>
                </div>
                <ChevronRight
                  className="size-5 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
