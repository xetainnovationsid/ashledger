"use client";

import { useEffect, useState } from "react";
import { Badge, Button } from "@/components/ui";
import { useOnline } from "@/components/pwa";
import { useSync } from "@/lib/sync/client";

export const STALE_SYNC_MS = 10 * 60 * 1000;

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
      <span className="text-xs text-muted" title="Data tersimpan di perangkat ini. Sinkronisasi aktif setelah Supabase dikonfigurasi dan masuk dengan akun sungguhan.">
        <Badge tone="neutral">Mode lokal</Badge>
      </span>
    );
  }
  const pendingSince = s.oldestPendingAt ? Date.parse(s.oldestPendingAt) : null;
  const elapsed = pendingSince !== null && now !== null ? now - pendingSince : 0;
  const pendingMinutes = pendingSince === null ? 0 : Math.max(1, Math.floor(elapsed / 60_000));
  const stale = pendingSince !== null && now !== null && elapsed >= STALE_SYNC_MS;
  const syncedAt = s.latestSyncedAt ?? s.lastSyncAt;
  const syncedTime = syncedAt
    ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(syncedAt))
    : null;
  const status = !online
    ? "Offline, tersimpan di perangkat"
    : s.busy
      ? "Menyinkronkan…"
      : s.pending > 0
        ? stale || s.lastError ? `Belum tersinkron (${pendingMinutes} menit)` : "Menyimpan…"
        : s.lastError
          ? "Sinkronisasi belum berhasil"
          : syncedTime
            ? `Tersinkron pukul ${syncedTime}`
            : "Belum tersinkron";
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      {s.conflicts > 0 ? <Badge tone="notice">{s.conflicts} perlu dipilih (konflik)</Badge> : null}
      <Badge tone={stale || s.lastError ? "notice" : s.pending > 0 ? "info" : "neutral"}>{status}</Badge>
      {stale ? <span role="status" className="text-xs text-notice-fg">Ada {s.pending} perubahan yang belum terkirim.</span> : null}
      <Button variant="ghost" className="min-h-11 px-3" disabled={s.busy || !online} onClick={s.syncNow}>
        {s.busy ? "Menyinkronkan…" : "Sinkron sekarang"}
      </Button>
    </span>
  );
}
