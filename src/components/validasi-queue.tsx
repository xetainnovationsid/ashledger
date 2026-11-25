"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { reminderState } from "@/lib/calc/closure";
import { db, type KejadianLocal } from "@/lib/db/local";
import { lihatUrl } from "@/lib/routes";
import { jenisLabel, STATUS_LABEL } from "@/lib/labels";

function Group({ title, rows, today }: { title: string; rows: KejadianLocal[]; today: string }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title} <span className="text-base font-normal text-muted">({rows.length})</span></h2>
      {rows.length === 0 ? <Card><p className="text-muted">Tidak ada.</p></Card> : null}
      <ul className="space-y-3">
        {rows.map((k) => {
          const due = reminderState({ pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal }, today) === "jatuh_tempo";
          return (
            <li key={k.id}>
              <Link href={lihatUrl(k.id)} className="block min-h-12 rounded-lg border border-border bg-surface p-4 hover:bg-background">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{jenisLabel(k.jenisObjek)}</span>
                  <Badge tone="info">{STATUS_LABEL[k.status]}</Badge>
                  {k.taksirCepat ? <Badge tone="notice">Taksir cepat</Badge> : null}
                  {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
                </div>
                <p className="mt-1 text-muted">{k.tanggal}{k.kecamatan ? ` · ${k.kecamatan}` : ""} · penilai {k.penilai || "-"}</p>
                {due ? <p className="mt-1 text-sm text-notice-fg">Tindak lanjut pendataan sudah waktunya ({k.tindakLanjutTanggal}).</p> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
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
