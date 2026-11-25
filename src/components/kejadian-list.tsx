"use client";

import { useLiveQuery } from "dexie-react-hooks";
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

  const newButton = canCreate ? <Link href="/kejadian/baru" className={buttonClass()}>Penilaian baru</Link> : null;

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
        <div role="status" className="rounded-lg bg-notice-bg p-3 text-notice-fg">
          {due.length} kejadian masih dalam pendataan dan sudah waktunya ditindaklanjuti, sampai nilai finalnya terisi.
        </div>
      ) : null}
      <ul className="space-y-3">
        {visible.map((k) => {
          const reminder = reminderState({ pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal }, today);
          const own = k.dibuatOleh === actor.userId && can(actor.role, "kejadian.buat");
          return (
            <li key={k.id}>
              <Link
                href={own && dapatDiubah(k.status) ? ubahUrl(k.id) : lihatUrl(k.id)}
                className="block min-h-12 rounded-lg border border-border bg-surface p-4 hover:bg-background"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{jenisLabel(k.jenisObjek)}</span>
                  <Badge tone={k.status === "draft" ? "neutral" : "info"}>{STATUS_LABEL[k.status]}</Badge>
                  {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
                  {k.isDummy ? <Badge tone="notice">Data contoh</Badge> : null}
                </div>
                <p className="mt-1 text-muted">
                  {k.tanggal}{k.kecamatan ? ` · ${k.kecamatan}` : ""}{k.alamat ? ` · ${k.alamat}` : ""}
                </p>
                {reminder === "jatuh_tempo" ? (
                  <p className="mt-1 text-sm text-notice-fg">Tindak lanjut pendataan dijadwalkan {k.tindakLanjutTanggal} dan perlu dilakukan.</p>
                ) : reminder === "mendatang" ? (
                  <p className="mt-1 text-sm text-muted">Tindak lanjut pendataan: {k.tindakLanjutTanggal}</p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
