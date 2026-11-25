"use client";

import { Badge, Button } from "@/components/ui";
import { useOnline } from "@/components/pwa";
import { useSync } from "@/lib/sync/client";

/** Small status line: where this device's data stands relative to the server. */
export function SyncStatus() {
  const online = useOnline();
  const s = useSync();
  if (!s.session) return null;

  if (!s.enabled) {
    return (
      <span className="text-xs text-muted" title="Data tersimpan di perangkat ini. Sinkronisasi aktif setelah Supabase dikonfigurasi dan masuk dengan akun sungguhan.">
        <Badge tone="neutral">Mode lokal</Badge>
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      {s.conflicts > 0 ? <Badge tone="notice">{s.conflicts} perlu dipilih (konflik)</Badge> : null}
      {s.lastError ? <Badge tone="notice">Belum terkirim</Badge> : null}
      {!online ? <Badge tone="notice">Tanpa sambungan{s.pending > 0 ? ` · ${s.pending} menunggu` : ""}</Badge>
        : s.pending > 0 ? <Badge tone="info">{s.pending} menunggu dikirim</Badge>
        : <Badge tone="neutral">Tersinkron</Badge>}
      <Button variant="ghost" className="min-h-10 px-3" disabled={s.busy || !online} onClick={s.syncNow}>
        {s.busy ? "Menyinkronkan…" : "Sinkronkan"}
      </Button>
    </span>
  );
}
