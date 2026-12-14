"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button } from "@/components/ui";
import { useSession } from "@/lib/auth/session";
import { db } from "@/lib/db/local";
import { jenisLabel } from "@/lib/labels";
import { buildNotifications, type AppNotification, type NotificationKind } from "@/lib/notifications";

const SEEN_STORAGE_PREFIX = "ashledger.notif.seen.";

const KIND_META: Record<NotificationKind, { label: string; tone: "info" | "success" | "notice" }> = {
  perlu_validasi: { label: "Perlu divalidasi", tone: "info" },
  divalidasi: { label: "Sudah divalidasi", tone: "success" },
  dikembalikan: { label: "Dikembalikan validator", tone: "notice" },
};

function readSeen(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${SEEN_STORAGE_PREFIX}${userId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function writeSeen(userId: string, stamps: Set<string>) {
  try {
    localStorage.setItem(`${SEEN_STORAGE_PREFIX}${userId}`, JSON.stringify([...stamps].slice(-200)));
  } catch {
    /* ignore storage quota errors */
  }
}

type FilterTab = "semua" | "validasi" | "laporan";

export function NotificationBell() {
  const { session } = useSession();
  const rows = useLiveQuery(() => db().kejadian.toArray(), [], []);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<FilterTab>("semua");
  const [seenVersion, setSeenVersion] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  const notifications = useMemo<AppNotification[]>(() => {
    if (!session) return [];
    return buildNotifications(rows, session.userId, session.role);
  }, [rows, session]);

  const seen = useMemo(() => {
    void seenVersion;
    if (!session || typeof window === "undefined") return new Set<string>();
    return readSeen(session.userId);
  }, [session, seenVersion]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !seen.has(n.stamp)).length,
    [notifications, seen],
  );

  const isBoth =
    session?.role === "system_admin" || session?.role === "admin" || session?.role === "pimpinan";

  const visible = useMemo(() => {
    if (!isBoth || tab === "semua") return notifications;
    if (tab === "validasi") return notifications.filter((n) => n.kind === "perlu_validasi");
    return notifications.filter((n) => n.kind !== "perlu_validasi");
  }, [notifications, isBoth, tab]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!session) return null;

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 180);
  };

  const markRead = (stamp: string) => {
    const next = readSeen(session.userId);
    next.add(stamp);
    writeSeen(session.userId, next);
    setSeenVersion((v) => v + 1);
  };

  const markAllRead = () => {
    const next = readSeen(session.userId);
    for (const n of notifications) next.add(n.stamp);
    writeSeen(session.userId, next);
    setSeenVersion((v) => v + 1);
  };

  const subtitle =
    session.role === "validator"
      ? "Daftar kejadian yang menunggu validasi Anda."
      : session.role === "petugas"
        ? "Pembaruan laporan Anda yang sudah divalidasi atau dikembalikan."
        : "Daftar kejadian yang perlu divalidasi serta laporan yang divalidasi atau dikembalikan.";

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => {
        cancelClose();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : "Notifikasi"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-foreground/[0.06] focus:outline-none focus:ring-2 focus:ring-primary/40"
      >
        <Bell className="size-4.5" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-4.5 items-center justify-center rounded-full bg-notice-fg px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-background">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Kotak notifikasi"
          className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
        >
          <div className="flex items-start justify-between gap-2 border-b border-border/70 pb-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">Notifikasi</p>
              <p className="text-xs leading-relaxed text-muted">{subtitle}</p>
            </div>
            {unreadCount > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="min-h-8 shrink-0 px-2 text-xs"
                onClick={markAllRead}
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                <span>Tandai dibaca</span>
              </Button>
            ) : null}
          </div>

          {isBoth && notifications.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Filter notifikasi">
              {(
                [
                  ["semua", `Semua (${notifications.length})`],
                  ["validasi", `Validasi (${notifications.filter((n) => n.kind === "perlu_validasi").length})`],
                  ["laporan", `Laporan (${notifications.filter((n) => n.kind !== "perlu_validasi").length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    tab === key
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-elevated text-muted hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-3 max-h-80 overflow-y-auto pr-0.5">
            {visible.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                Belum ada notifikasi saat ini.
              </p>
            ) : (
              <ul className="space-y-2">
                {visible.slice(0, 20).map((n) => {
                  const meta = KIND_META[n.kind];
                  const isUnread = !seen.has(n.stamp);
                  return (
                    <li
                      key={n.stamp}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        isUnread
                          ? "border-primary/40 bg-primary/[0.06]"
                          : "border-border/80 bg-background/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            {isUnread ? (
                              <span className="size-1.5 rounded-full bg-primary" aria-label="Belum dibaca" />
                            ) : null}
                          </div>
                          <p className="truncate text-xs font-semibold text-foreground">
                            {jenisLabel(n.jenisObjek)}
                          </p>
                          <p className="font-mono text-[11px] text-muted">
                            {n.tanggal}
                            {n.kecamatan ? ` · ${n.kecamatan}` : ""}
                            {n.penilai ? ` · ${n.penilai}` : ""}
                          </p>
                          {n.catatan ? (
                            <p className="text-xs leading-relaxed text-notice-fg">
                              Catatan validator: “{n.catatan}”
                            </p>
                          ) : null}
                        </div>
                        <Link
                          href={n.href}
                          onClick={() => {
                            markRead(n.stamp);
                            setOpen(false);
                          }}
                          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Buka</span>
                          <ChevronRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
