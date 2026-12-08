"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Button, cn } from "@/components/ui";
import { useOnline } from "@/components/pwa";
import { useSync } from "@/lib/sync/client";

export const STALE_SYNC_MS = 10 * 60 * 1000;

function formatPendingDuration(elapsedMs: number): string {
  const totalMinutes = Math.max(1, Math.floor(elapsedMs / 60_000));
  if (totalMinutes < 60) return `${totalMinutes} menit`;
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) return `${totalHours} jam`;
  const totalDays = Math.floor(totalHours / 24);
  if (totalDays < 30) return `${totalDays} hari`;
  const totalMonths = Math.floor(totalDays / 30);
  if (totalMonths < 12) return `${totalMonths} bulan`;
  const totalYears = Math.floor(totalMonths / 12);
  return `${totalYears} tahun`;
}

/** Small status line: where this device's data stands relative to the server. */
export function SyncStatus() {
  const online = useOnline();
  const s = useSync();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    if (!s.oldestPendingAt) return;
    const id = window.setInterval(update, 30_000);
    return () => window.clearInterval(id);
  }, [s.oldestPendingAt]);

  if (!s.session) return null;

  if (!s.enabled) {
    return (
      <span className="shrink-0 text-xs text-muted" title="Data tersimpan di perangkat ini. Sinkronisasi aktif setelah Supabase dikonfigurasi dan masuk dengan akun sungguhan.">
        <Badge tone="neutral">Mode lokal</Badge>
      </span>
    );
  }
  const pendingSince = s.oldestPendingAt ? Date.parse(s.oldestPendingAt) : null;
  const elapsed = pendingSince !== null && now !== null ? Math.max(0, now - pendingSince) : 0;
  const pendingLabel = pendingSince === null ? "" : formatPendingDuration(elapsed);
  const stale = pendingSince !== null && now !== null && elapsed >= STALE_SYNC_MS;
  const syncedAt = s.latestSyncedAt ?? s.lastSyncAt;
  const syncedTime = syncedAt
    ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(syncedAt))
    : null;
  const status = !online
    ? "Offline · tersimpan lokal"
    : s.busy
      ? "Menyinkronkan…"
      : s.pending > 0
        ? stale || s.lastError
          ? `Belum tersinkron (${pendingLabel})`
          : "Menyimpan…"
        : s.lastError
          ? "Gagal sinkron"
          : syncedTime
            ? `Tersinkron ${syncedTime}`
            : "Belum tersinkron";

  const errDetail = s.recordError ?? s.lastError;
  const detailTitle = stale
    ? `Ada ${s.pending} perubahan yang belum terkirim.${errDetail ? ` (${errDetail})` : ""}`
    : errDetail
      ? `Sinkronisasi belum berhasil: ${errDetail}`
      : undefined;

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      {s.conflicts > 0 ? <Badge tone="notice">{s.conflicts} konflik</Badge> : null}
      <span role="status" title={detailTitle}>
        <Badge tone={stale || s.lastError ? "notice" : s.pending > 0 ? "info" : "neutral"}>{status}</Badge>
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="min-h-9 shrink-0 whitespace-nowrap px-2.5 text-xs"
        disabled={s.busy || !online}
        onClick={s.syncNow}
        title="Sinkronkan perubahan sekarang"
      >
        <RefreshCw className={cn("size-3.5", s.busy && "animate-spin")} aria-hidden="true" />
        <span>{s.busy ? "Sinkron…" : "Sinkron"}</span>
      </Button>
    </span>
  );
}
