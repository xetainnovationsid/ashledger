"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Alert, Badge, buttonClass, Card, cn, inputClass } from "@/components/ui";
import { can } from "@/lib/auth/permissions";
import { reminderState } from "@/lib/calc/closure";
import { useActor } from "@/lib/db/hooks";
import { dapatDiubah, db, type KejadianLocal } from "@/lib/db/local";
import { jenisLabel, STATUS_LABEL } from "@/lib/labels";
import { lihatUrl, ubahUrl } from "@/lib/routes";

type Status = KejadianLocal["status"];

const STATUS_FILTER_ORDER: Status[] = ["draft", "diajukan", "dikembalikan", "divalidasi", "ditutup"];

function statusTone(s: Status): "neutral" | "info" | "notice" | "success" {
  if (s === "diajukan") return "info";
  if (s === "dikembalikan") return "notice";
  if (s === "divalidasi") return "success";
  return "neutral";
}

export function KejadianList() {
  const { actor } = useActor();
  const rows = useLiveQuery(() => db().kejadian.orderBy("updatedAt").reverse().toArray(), [], null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "semua">("semua");
  const canCreate = can(actor?.role, "kejadian.buat");

  const visible = useMemo(() => {
    if (!rows || !actor) return [];
    // Officers see only their own records (the database enforces the same with RLS); reviewers see all.
    return can(actor.role, "kejadian.lihat_semua") ? rows : rows.filter((k) => k.dibuatOleh === actor.userId);
  }, [rows, actor]);

  const statusCounts = useMemo(() => {
    const counts: Record<Status, number> = {
      draft: 0,
      diajukan: 0,
      dikembalikan: 0,
      divalidasi: 0,
      ditutup: 0,
    };
    for (const k of visible) counts[k.status] += 1;
    return counts;
  }, [visible]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visible.filter((k) => {
      if (statusFilter !== "semua" && k.status !== statusFilter) return false;
      if (!q) return true;
      return `${jenisLabel(k.jenisObjek)} ${k.kecamatan} ${k.alamat} ${k.tanggal} ${STATUS_LABEL[k.status]}`
        .toLowerCase()
        .includes(q);
    });
  }, [visible, query, statusFilter]);

  const newButton = canCreate ? (
    <Link href="/kejadian/baru" className={buttonClass()}>
      <Plus className="size-4" aria-hidden="true" />
      <span>Penilaian baru</span>
    </Link>
  ) : null;

  if (rows === null || !actor) return <p className="text-muted">Memuat…</p>;

  if (visible.length === 0) {
    return (
      <Card className="space-y-4">
        <p className="text-muted">Belum ada kejadian yang dapat Anda lihat di perangkat ini.</p>
        {newButton}
      </Card>
    );
  }

  // Read the clock only after data has loaded in the browser, never during prerender.
  const today = new Date().toISOString().slice(0, 10);
  const due = visible.filter(
    (k) =>
      reminderState(
        { pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal },
        today,
      ) === "jatuh_tempo",
  );

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-md space-y-1.5">
            <label htmlFor="cari-kejadian" className="block text-sm font-medium text-foreground">
              Cari kejadian
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="cari-kejadian"
                type="search"
                className={cn(inputClass, "pl-10 pr-10")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari objek, kecamatan, alamat, atau tanggal"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-surface hover:text-foreground"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
          {newButton ? <div className="shrink-0">{newButton}</div> : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status kejadian">
            <button
              type="button"
              onClick={() => setStatusFilter("semua")}
              aria-pressed={statusFilter === "semua"}
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-sm font-medium transition-colors",
                statusFilter === "semua"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background/70 text-muted hover:border-foreground/35 hover:text-foreground",
              )}
            >
              <span>Semua</span>
              <span className="font-mono text-xs opacity-80">{visible.length}</span>
            </button>
            {STATUS_FILTER_ORDER.map((s) => {
              const active = statusFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background/70 text-muted hover:border-foreground/35 hover:text-foreground",
                  )}
                >
                  <span>{STATUS_LABEL[s]}</span>
                  <span className="font-mono text-xs opacity-75">{statusCounts[s]}</span>
                </button>
              );
            })}
          </div>
          <p className="font-mono text-xs text-muted">
            Menampilkan <strong className="text-foreground">{filtered.length}</strong> dari {visible.length} catatan
          </p>
        </div>
      </Card>

      {due.length > 0 ? (
        <Alert tone="notice" title="Tindak lanjut pendataan">
          {due.length} kejadian masih dalam pendataan dan sudah waktunya ditindaklanjuti, sampai nilai finalnya terisi.
        </Alert>
      ) : null}

      {filtered.length === 0 ? (
        <Alert tone="neutral" title="Tidak ada kejadian yang cocok">
          Ubah kata kunci pencarian atau pilih status lain untuk melihat catatan kejadian.
        </Alert>
      ) : (
        <ul className="divide-y divide-border/80 rounded-[3px] border border-border/85 bg-surface/95">
          {filtered.map((k) => {
            const reminder = reminderState(
              { pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal },
              today,
            );
            const own = k.dibuatOleh === actor.userId && can(actor.role, "kejadian.buat");
            return (
              <li key={k.id}>
                <Link
                  href={own && dapatDiubah(k.status) ? ubahUrl(k.id) : lihatUrl(k.id)}
                  className="group flex min-h-16 items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-surface-elevated/70"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tracking-[-0.01em] text-foreground">
                        {jenisLabel(k.jenisObjek)}
                      </span>
                      <Badge tone={statusTone(k.status)}>{STATUS_LABEL[k.status]}</Badge>
                      {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
                      {k.isDummy ? <Badge tone="notice">Data contoh</Badge> : null}
                    </div>
                    <p className="text-sm text-muted">
                      <span className="font-mono text-xs text-foreground/90">{k.tanggal}</span>
                      {k.kecamatan ? ` · ${k.kecamatan}` : ""}
                      {k.alamat ? ` · ${k.alamat}` : ""}
                    </p>
                    {reminder === "jatuh_tempo" ? (
                      <p className="text-xs font-medium text-notice-fg">
                        Tindak lanjut pendataan dijadwalkan {k.tindakLanjutTanggal} dan perlu dilakukan.
                      </p>
                    ) : reminder === "mendatang" ? (
                      <p className="text-xs text-muted">Tindak lanjut pendataan: {k.tindakLanjutTanggal}</p>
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
    </div>
  );
}
