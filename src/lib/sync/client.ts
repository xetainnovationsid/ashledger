"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useSession, type Session } from "../auth/session";
import { db } from "../db/local";
import { supabaseBrowser, supabaseConfigured } from "../supabase/client";
import { listenForSyncWake, requestBackgroundSync, setAttentionBadge } from "./background";
import { cursorStorageKey } from "./cursor";
import { isSyncEligible, resolveConflict, runSync, type SyncActor } from "./engine";
import { supabaseRemote } from "./supabase-remote";

const CURSOR_KEY = "ashledger.syncCursor";
const INTERVAL_MS = 30_000;
const DEBOUNCE_MS = 7_000;

export interface SyncItem {
  id: string;
  tanggal: string;
  kecamatan: string;
  objek: string;
  alasan: string | null;
}

interface State {
  busy: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
}

let state: State = { busy: false, lastSyncAt: null, lastError: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

/** Whether this session can sync: a Supabase project is configured and the user signed in for real (not a demo account). */
export const canSync = (s: Session | null) => supabaseConfigured && !!s && !s.demo;

let running = false;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/** One sync pass. Concurrent calls are ignored; the result is kept in a small shared state for the status badge. */
export async function syncNow(session: Session): Promise<void> {
  if (running || !canSync(session) || !navigator.onLine) return;
  running = true;
  set({ busy: true });
  try {
    const actor: SyncActor = { userId: session.userId, role: session.role };
    const cursorKey = cursorStorageKey(CURSOR_KEY, session.userId, session.role);
    const cursor = localStorage.getItem(cursorKey);
    const r = await runSync(supabaseRemote(supabaseBrowser()), actor, cursor);
    if (r.cursor) localStorage.setItem(cursorKey, r.cursor);
    set({ lastSyncAt: new Date().toISOString(), lastError: r.errors > 0 ? `${r.errors} record belum terkirim` : null });
  } catch (e) {
    set({ lastError: e instanceof Error ? e.message : "Sinkronisasi belum berhasil." });
  } finally {
    running = false;
    set({ busy: false });
  }
}

export async function resolve(session: Session, id: string, choice: "server" | "perangkat"): Promise<void> {
  if (!canSync(session)) return;
  await resolveConflict(id, choice, supabaseRemote(supabaseBrowser()));
  await syncNow(session);
}

/** Resolves multiple conflicts or stuck sync errors in one pass (used by System Admin quick-resolve button). */
export async function resolveAll(session: Session, ids: string[], choice: "server" | "perangkat"): Promise<void> {
  if (!canSync(session) || ids.length === 0) return;
  const remote = supabaseRemote(supabaseBrowser());
  for (const id of ids) {
    await resolveConflict(id, choice, remote);
  }
  await syncNow(session);
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
};
const getState = () => state;

/** Starts automatic sync (on load, when the connection returns, and on a timer) and exposes the status. */
export function useSync() {
  const { session } = useSession();
  const s = useSyncExternalStore(subscribe, getState, getState);
  const counts = useLiveQuery(async () => {
    const all = await db().kejadian.toArray();
    const real = all.filter((k) => isSyncEligible(k, session?.userId));
    const pending = real.filter((k) => k.syncState === "menunggu");
    const firstError = pending.find((k) => k.syncError)?.syncError ?? null;
    return {
      pending: pending.length,
      conflicts: real.filter((k) => k.syncState === "konflik").length,
      conflictItems: real
        .filter((k) => k.syncState === "konflik")
        .map((k) => ({ id: k.id, tanggal: k.tanggal, kecamatan: k.kecamatan, objek: k.jenisObjek, alasan: k.syncError })),
      pendingItems: pending
        .filter((k) => k.syncError)
        .map((k) => ({ id: k.id, tanggal: k.tanggal, kecamatan: k.kecamatan, objek: k.jenisObjek, alasan: k.syncError })),
      oldestPendingAt: pending.map((k) => k.updatedAt).sort()[0] ?? null,
      latestSyncedAt: real.map((k) => k.syncedAt).filter((v): v is string => !!v).sort().at(-1) ?? null,
      recordError: firstError,
    };
  }, [session?.userId], { pending: 0, conflicts: 0, conflictItems: [] as SyncItem[], pendingItems: [] as SyncItem[], oldestPendingAt: null, latestSyncedAt: null, recordError: null });

  useEffect(() => {
    if (!session || !canSync(session)) return;
    void syncNow(session);
    const t = setInterval(() => {
      // Always poll (not only when something is pending), otherwise a device that has nothing to send never
      // learns about records submitted or validated by other people.
      if (navigator.onLine && document.visibilityState === "visible") void syncNow(session);
    }, INTERVAL_MS);
    const onOnline = () => void syncNow(session);
    const onVisible = () => {
      if (document.visibilityState === "visible") void syncNow(session);
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    // The service worker wakes this page when the connection is back, even while it is in the background.
    const stopWake = listenForSyncWake(() => void syncNow(session));
    return () => {
      stopWake();
      clearInterval(t);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session, counts.pending]);

  useEffect(() => {
    if (!session || !canSync(session) || counts.pending === 0) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (navigator.onLine) void syncNow(session);
    }, DEBOUNCE_MS);
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = null;
    };
  }, [session, counts.pending]);

  // Anything still to send: ask the browser to wake us when the connection returns, and show the count on the app icon.
  const attention = counts.pending + counts.conflicts;
  useEffect(() => {
    if (!session || !canSync(session)) return;
    setAttentionBadge(attention);
    if (counts.pending > 0) void requestBackgroundSync();
  }, [session, attention, counts.pending]);

  const now = useCallback(() => { if (session) void syncNow(session); }, [session]);
  return { ...s, ...counts, session, enabled: canSync(session), syncNow: now };
}
