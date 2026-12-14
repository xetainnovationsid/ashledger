"use client";

import { AlertTriangle, ChevronRight, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, cn } from "@/components/ui";
import { useOnline } from "@/components/pwa";
import { jenisLabel } from "@/lib/labels";
import { lihatKendalaUrl } from "@/lib/routes";
import { resolveAll, useSync, type SyncItem } from "@/lib/sync/client";
import { humanizeSyncError } from "@/lib/sync/error-messages";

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

function SyncIssueList({
  items,
  emptyFallback,
  onSelect,
}: {
  items: SyncItem[];
  emptyFallback: string;
  onSelect: () => void;
}) {
  if (items.length === 0) {
    return <p className="text-xs leading-relaxed text-muted">{emptyFallback}</p>;
  }
  return (
    <ul className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
      {items.map((item) => (
        <li key={item.id} className="rounded-xl border border-border/80 bg-background/70 p-2.5 text-left">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{jenisLabel(item.objek)}</p>
              <p className="font-mono text-[11px] text-muted">
                {item.tanggal}
                {item.kecamatan ? ` · ${item.kecamatan}` : ""}
                {` · ${item.id.slice(0, 8)}`}
              </p>
            </div>
            <Link
              href={lihatKendalaUrl(item.id)}
              onClick={onSelect}
              className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
            >
              <span>Buka</span>
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed whitespace-normal text-foreground/90">
            {humanizeSyncError(item.alasan)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Small status line: where this device's data stands relative to the server. */
export function SyncStatus() {
  const online = useOnline();
  const s = useSync();
  const [now, setNow] = useState<number | null>(null);
  const [openMenu, setOpenMenu] = useState<"conflict" | "error" | null>(null);
  const [resolving, setResolving] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const isSysAdmin = s.session?.role === "system_admin" || s.session?.role === "admin";

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    if (!s.oldestPendingAt) return;
    const id = window.setInterval(update, 30_000);
    return () => window.clearInterval(id);
  }, [s.oldestPendingAt]);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpenMenu(null), 160);
  };

  if (!s.session) return null;

  if (!s.enabled) {
    return (
      <span
        className="shrink-0 text-xs text-muted"
        title="Data tersimpan di perangkat ini. Sinkronisasi aktif setelah Supabase dikonfigurasi dan masuk dengan akun sungguhan."
      >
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
            ? (
                <>
                  Tersinkron<span className="hidden sm:inline"> {syncedTime}</span>
                </>
              )
            : "Belum tersinkron";

  const errDetail = s.recordError ?? s.lastError;
  const hasErrorDetails = Boolean(errDetail || s.pendingItems.length > 0 || stale);
  const detailTitle = stale
    ? `Ada ${s.pending} perubahan yang belum terkirim.${errDetail ? ` (${humanizeSyncError(errDetail)})` : ""}`
    : errDetail
      ? `Sinkronisasi belum berhasil: ${humanizeSyncError(errDetail)}`
      : undefined;

  return (
    <span ref={containerRef} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      {s.conflicts > 0 ? (
        <div
          className="relative"
          onMouseEnter={() => {
            cancelClose();
            setOpenMenu("conflict");
          }}
          onMouseLeave={scheduleClose}
        >
          <button
            type="button"
            onClick={() => setOpenMenu((prev) => (prev === "conflict" ? null : "conflict"))}
            aria-expanded={openMenu === "conflict"}
            aria-haspopup="dialog"
            className="cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <Badge tone="notice" className="gap-1">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              <span>{s.conflicts} konflik</span>
            </Badge>
          </button>

          {openMenu === "conflict" ? (
            <div
              role="dialog"
              aria-label="Rincian data konflik"
              className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
            >
              <div className="mb-3 space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Ada {s.conflicts} data bentrok (perlu dipilih)
                </p>
                <p className="text-xs leading-relaxed whitespace-normal text-muted">
                  Data yang sama diubah di dua tempat (HP/laptop ini dan pusat). Data Anda tidak hilang — klik{" "}
                  <strong className="text-foreground">Buka</strong> untuk memilih versi yang dipakai.
                </p>
              </div>
              <SyncIssueList
                items={s.conflictItems}
                emptyFallback="Buka menu Kejadian untuk memeriksa catatan yang bentrok."
                onSelect={() => setOpenMenu(null)}
              />
              {isSysAdmin && s.conflictItems.length > 0 && s.session ? (
                <div className="mt-3 border-t border-border/70 pt-3">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    disabled={resolving || s.busy || !online}
                    onClick={async () => {
                      if (!s.session) return;
                      setResolving(true);
                      try {
                        await resolveAll(
                          s.session,
                          s.conflictItems.map((c) => c.id),
                          "server",
                        );
                        setOpenMenu(null);
                      } finally {
                        setResolving(false);
                      }
                    }}
                  >
                    {resolving ? "Menyelesaikan…" : "Selesaikan semua (pakai versi pusat)"}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className="relative"
        onMouseEnter={() => {
          if (!hasErrorDetails) return;
          cancelClose();
          setOpenMenu("error");
        }}
        onMouseLeave={() => {
          if (hasErrorDetails) scheduleClose();
        }}
      >
        {hasErrorDetails ? (
          <button
            type="button"
            onClick={() => setOpenMenu((prev) => (prev === "error" ? null : "error"))}
            aria-expanded={openMenu === "error"}
            aria-haspopup="dialog"
            className="cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <Badge className="max-w-[116px] truncate sm:max-w-none" tone={stale || s.lastError ? "notice" : s.pending > 0 ? "info" : "neutral"}>{status}</Badge>
          </button>
        ) : (
          <span role="status" title={detailTitle}>
            <Badge className="max-w-[116px] truncate sm:max-w-none" tone={stale || s.lastError ? "notice" : s.pending > 0 ? "info" : "neutral"}>{status}</Badge>
          </span>
        )}

        {openMenu === "error" && hasErrorDetails ? (
          <div
            role="dialog"
            aria-label="Rincian kendala sinkronisasi"
            className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
          >
            <div className="mb-3 space-y-1">
              <p className="text-sm font-semibold text-foreground">Kendala kirim data ke pusat</p>
              <p className="text-xs leading-relaxed whitespace-normal text-muted">
                {errDetail
                  ? humanizeSyncError(errDetail)
                  : `Ada ${s.pending} perubahan yang belum terkirim ke pusat.`}
              </p>
            </div>
            <SyncIssueList
              items={s.pendingItems}
              emptyFallback="Pastikan koneksi internet lancar lalu tekan tombol Sinkron."
              onSelect={() => setOpenMenu(null)}
            />
            {isSysAdmin && s.session ? (
              <div className="mt-3 flex flex-col gap-2 border-t border-border/70 pt-3">
                {s.pendingItems.length > 0 ? (
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    disabled={resolving || s.busy || !online}
                    onClick={async () => {
                      if (!s.session) return;
                      setResolving(true);
                      try {
                        await resolveAll(
                          s.session,
                          s.pendingItems.map((p) => p.id),
                          "server",
                        );
                        setOpenMenu(null);
                      } finally {
                        setResolving(false);
                      }
                    }}
                  >
                    {resolving ? "Menyelesaikan…" : "Selesaikan (pulihkan versi pusat)"}
                  </Button>
                ) : null}
                <Button
                  variant={s.pendingItems.length > 0 ? "secondary" : "primary"}
                  size="sm"
                  className="w-full"
                  disabled={resolving || s.busy || !online}
                  onClick={() => {
                    s.syncNow();
                    setOpenMenu(null);
                  }}
                >
                  {s.busy ? "Mengirim ulang…" : "Kirim ulang semua sekarang"}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="min-h-9 w-9 shrink-0 justify-center whitespace-nowrap px-0 text-xs sm:w-auto sm:px-2.5"
        disabled={s.busy || !online}
        onClick={s.syncNow}
        aria-label={s.busy ? "Menyinkronkan…" : "Sinkronkan perubahan sekarang"}
        title="Sinkronkan perubahan sekarang"
      >
        <RefreshCw className={cn("size-3.5", s.busy && "animate-spin")} aria-hidden="true" />
        <span className="hidden sm:inline">{s.busy ? "Sinkron…" : "Sinkron"}</span>
      </Button>
    </span>
  );
}
