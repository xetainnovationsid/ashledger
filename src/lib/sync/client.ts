"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useSession, type Session } from "../auth/session";
import { db } from "../db/local";
import { supabaseBrowser, supabaseConfigured } from "../supabase/client";
import { resolveConflict, runSync, type SyncActor } from "./engine";
import { supabaseRemote } from "./supabase-remote";

const CURSOR_KEY = "ashledger.syncCursor";
const INTERVAL_MS = 30_000;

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

/** One sync pass. Concurrent calls are ignored; the result is kept in a small shared state for the status badge. */
export async function syncNow(session: Session): Promise<void> {
  if (running || !canSync(session) || !navigator.onLine) return;
  running = true;
  set({ busy: true });
  try {
    const actor: SyncActor = { userId: session.userId, role: session.role };
    const cursor = localStorage.getItem(CURSOR_KEY);
    const r = await runSync(supabaseRemote(supabaseBrowser()), actor, cursor);
    if (r.cursor) localStorage.setItem(CURSOR_KEY, r.cursor);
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
    const real = all.filter((k) => !k.isDummy && k.status !== "draft");
    return {
      pending: real.filter((k) => k.syncState === "menunggu").length,
      conflicts: real.filter((k) => k.syncState === "konflik").length,
    };
  }, [], { pending: 0, conflicts: 0 });

  useEffect(() => {
    if (!session || !canSync(session)) return;
    void syncNow(session);
    const t = setInterval(() => void syncNow(session), INTERVAL_MS);
    const onOnline = () => void syncNow(session);
    window.addEventListener("online", onOnline);
    return () => { clearInterval(t); window.removeEventListener("online", onOnline); };
  }, [session]);

  const now = useCallback(() => { if (session) void syncNow(session); }, [session]);
  return { ...s, ...counts, session, enabled: canSync(session), syncNow: now };
}
