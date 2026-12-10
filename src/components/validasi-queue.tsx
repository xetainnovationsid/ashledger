"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion";
import { Badge, Card, StatCard } from "@/components/ui";
import { reminderState } from "@/lib/calc/closure";
import { db, type KejadianLocal } from "@/lib/db/local";
import { jenisLabel, STATUS_LABEL } from "@/lib/labels";
import { lihatUrl } from "@/lib/routes";

type Status = KejadianLocal["status"];

function statusTone(s: Status): "neutral" | "info" | "notice" | "success" {
  if (s === "diajukan") return "info";
  if (s === "dikembalikan") return "notice";
  if (s === "divalidasi") return "success";
  return "neutral";
}

function Group({
  id,
  eyebrow,
  title,
  rows,
  today,
}: {
  id: string;
  eyebrow: string;
  title: string;
  rows: KejadianLocal[];
  today: string;
}) {
  return (
    <Reveal>
      <section id={id} className="scroll-mt-24 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border/80 pb-2.5">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-muted">{eyebrow}</p>
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-foreground sm:text-xl">{title}</h2>
          </div>
          <Badge tone="neutral">{rows.length} catatan</Badge>
        </div>
        {rows.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">Tidak ada antrean pada kelompok ini.</p>
          </Card>
        ) : (
          <ul className="divide-y divide-border/80 rounded-xl border border-border/85 bg-surface/95">
            {rows.map((k) => {
              const due =
                reminderState(
                  { pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal },
                  today,
                ) === "jatuh_tempo";
              return (
                <li key={k.id}>
                  <Link
                    href={lihatUrl(k.id)}
                    className="group flex min-h-16 items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-surface-elevated/70"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold tracking-[-0.01em] text-foreground">
                          {jenisLabel(k.jenisObjek)}
                        </span>
                        <Badge tone={statusTone(k.status)}>{STATUS_LABEL[k.status]}</Badge>
                        {k.taksirCepat ? <Badge tone="notice">Taksir cepat</Badge> : null}
                        {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
                      </div>
                      <p className="text-sm text-muted">
                        <span className="font-mono text-xs text-foreground/90">{k.tanggal}</span>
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
        )}
      </section>
    </Reveal>
  );
}

export function ValidasiQueue() {
  const rows = useLiveQuery(() => db().kejadian.toArray(), [], null);
  if (rows === null) return <p className="text-muted">Memuat…</p>;
  const today = new Date().toISOString().slice(0, 10);
  const by = (s: KejadianLocal["status"]) =>
    rows.filter((k) => k.status === s).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const diajukan = by("diajukan");
  const divalidasi = by("divalidasi");
  const dikembalikan = by("dikembalikan");
  const berlanjut = rows
    .filter((k) => k.pendataanBerlanjut && k.status !== "ditutup")
    .sort((a, b) => (a.tindakLanjutTanggal ?? "").localeCompare(b.tindakLanjutTanggal ?? ""));

  return (
    <div className="space-y-8">
      <section aria-label="Ringkasan antrean validasi" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <a href="#menunggu-validasi" className="block h-full transition-transform hover:-translate-y-0.5">
          <StatCard
            tone={diajukan.length > 0 ? "primary" : "default"}
            label="Menunggu validasi"
            value={diajukan.length}
            detail="Perlu peninjauan & penetapan nilai final"
          />
        </a>
        <a href="#menunggu-penutupan" className="block h-full transition-transform hover:-translate-y-0.5">
          <StatCard
            label="Menunggu penutupan"
            value={divalidasi.length}
            detail="Sudah divalidasi, siap ditutup"
          />
        </a>
        <a href="#dikembalikan" className="block h-full transition-transform hover:-translate-y-0.5">
          <StatCard
            tone={dikembalikan.length > 0 ? "notice" : "default"}
            label="Dikembalikan"
            value={dikembalikan.length}
            detail="Sedang diperbaiki oleh petugas"
          />
        </a>
        <a href="#dalam-pendataan" className="block h-full transition-transform hover:-translate-y-0.5">
          <StatCard
            tone={berlanjut.length > 0 ? "notice" : "default"}
            label="Dalam pendataan"
            value={berlanjut.length}
            detail="Menunggu kelengkapan data lanjutan"
          />
        </a>
      </section>

      <Group id="menunggu-validasi" eyebrow="Antrean 01" title="Menunggu validasi" rows={diajukan} today={today} />
      <Group
        id="menunggu-penutupan"
        eyebrow="Antrean 02"
        title="Sudah divalidasi, menunggu penutupan"
        rows={divalidasi}
        today={today}
      />
      <Group id="dikembalikan" eyebrow="Antrean 03" title="Dikembalikan ke petugas" rows={dikembalikan} today={today} />
      <Group id="dalam-pendataan" eyebrow="Antrean 04" title="Masih dalam pendataan" rows={berlanjut} today={today} />
    </div>
  );
}
