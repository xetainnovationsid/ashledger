"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion";
import { Badge, Card } from "@/components/ui";
import { reminderState } from "@/lib/calc/closure";
import { db, type KejadianLocal } from "@/lib/db/local";
import { lihatUrl } from "@/lib/routes";
import { jenisLabel, STATUS_LABEL } from "@/lib/labels";

function Group({ title, rows, today }: { title: string; rows: KejadianLocal[]; today: string }) {
  return (
    <Reveal>
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 border-b border-border/75 pb-2">
          <h2 className="text-lg font-semibold tracking-[-0.015em] sm:text-xl">{title}</h2>
          <span className="font-mono text-xs tabular-nums text-muted">{rows.length} catatan</span>
        </div>
        {rows.length === 0 ? <Card><p className="text-sm text-muted">Tidak ada antrean pada kelompok ini.</p></Card> : null}
        {rows.length > 0 ? (
          <ul className="divide-y divide-border border border-border bg-surface/95">
            {rows.map((k) => {
              const due = reminderState({ pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal }, today) === "jatuh_tempo";
              return (
                <li key={k.id}>
                  <Link
                    href={lihatUrl(k.id)}
                    className="group flex min-h-14 items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-[#11214e]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold tracking-[-0.01em]">{jenisLabel(k.jenisObjek)}</span>
                        <Badge tone="info">{STATUS_LABEL[k.status]}</Badge>
                        {k.taksirCepat ? <Badge tone="notice">Taksir cepat</Badge> : null}
                        {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
                      </div>
                      <p className="text-sm text-muted">
                        <span className="font-mono text-xs">{k.tanggal}</span>
                        {k.kecamatan ? ` · ${k.kecamatan}` : ""} · penilai {k.penilai || "-"}
                      </p>
                      {due ? (
                        <p className="text-xs font-medium text-notice-fg">
                          Tindak lanjut pendataan sudah waktunya ({k.tindakLanjutTanggal}).
                        </p>
                      ) : null}
                    </div>
                    <ChevronRight
                      className="size-5 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>
    </Reveal>
  );
}

export function ValidasiQueue() {
  const rows = useLiveQuery(() => db().kejadian.toArray(), [], null);
  if (rows === null) return <p className="text-muted">Memuat…</p>;
  const today = new Date().toISOString().slice(0, 10);
  const by = (s: KejadianLocal["status"]) => rows.filter((k) => k.status === s).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div className="space-y-8">
      <Group title="Menunggu validasi" rows={by("diajukan")} today={today} />
      <Group title="Sudah divalidasi, menunggu penutupan" rows={by("divalidasi")} today={today} />
      <Group title="Dikembalikan ke petugas" rows={by("dikembalikan")} today={today} />
      <Group
        title="Masih dalam pendataan"
        rows={rows.filter((k) => k.pendataanBerlanjut && k.status !== "ditutup").sort((a, b) => (a.tindakLanjutTanggal ?? "").localeCompare(b.tindakLanjutTanggal ?? ""))}
        today={today}
      />
    </div>
  );
}
