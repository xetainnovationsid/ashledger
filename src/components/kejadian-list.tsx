"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { Badge, buttonClass, Card } from "@/components/ui";
import { can } from "@/lib/auth/permissions";
import { reminderState } from "@/lib/calc/closure";
import { useActor } from "@/lib/db/hooks";
import { dapatDiubah, db } from "@/lib/db/local";
import { lihatUrl, ubahUrl } from "@/lib/routes";
import { jenisLabel, STATUS_LABEL } from "@/lib/labels";

export function KejadianList() {
  const { actor } = useActor();
  const rows = useLiveQuery(() => db().kejadian.orderBy("updatedAt").reverse().toArray(), [], null);
  const canCreate = can(actor?.role, "kejadian.buat");

  const newButton = canCreate ? (
    <Link href="/kejadian/baru" className={buttonClass()}>
      <Plus className="size-4" aria-hidden="true" />
      <span>Penilaian baru</span>
    </Link>
  ) : null;

  if (rows === null || !actor) return <p className="text-muted">Memuat…</p>;
  // Officers see only their own records (the database enforces the same with RLS); reviewers see all.
  const visible = can(actor.role, "kejadian.lihat_semua") ? rows : rows.filter((k) => k.dibuatOleh === actor.userId);

  if (visible.length === 0) {
    return (
      <Card className="space-y-3">
        <p className="text-muted">Belum ada kejadian yang dapat Anda lihat di perangkat ini.</p>
        {newButton}
      </Card>
    );
  }
  // Read the clock only after data has loaded in the browser, never during prerender.
  const today = new Date().toISOString().slice(0, 10);
  const due = visible.filter(
    (k) => reminderState({ pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal }, today) === "jatuh_tempo",
  );

  return (
    <div className="space-y-4">
      {newButton ? <div>{newButton}</div> : null}
      {due.length > 0 ? (
        <div role="status" className="rounded-xl border border-notice-fg/20 bg-notice-bg p-3.5 text-sm text-notice-fg">
          {due.length} kejadian masih dalam pendataan dan sudah waktunya ditindaklanjuti, sampai nilai finalnya terisi.
        </div>
      ) : null}
      <ul className="divide-y divide-border border border-border bg-surface/95">
        {visible.map((k) => {
          const reminder = reminderState({ pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal }, today);
          const own = k.dibuatOleh === actor.userId && can(actor.role, "kejadian.buat");
          return (
            <li key={k.id}>
              <Link
                href={own && dapatDiubah(k.status) ? ubahUrl(k.id) : lihatUrl(k.id)}
                className="group flex min-h-14 items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-[#11214e]"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tracking-[-0.01em]">{jenisLabel(k.jenisObjek)}</span>
                    <Badge tone={k.status === "draft" ? "neutral" : "info"}>{STATUS_LABEL[k.status]}</Badge>
                    {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
                    {k.isDummy ? <Badge tone="notice">Data contoh</Badge> : null}
                  </div>
                  <p className="text-sm text-muted">
                    <span className="font-mono text-xs">{k.tanggal}</span>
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
    </div>
  );
}

