"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Role } from "../calc/status";

export interface Session {
  userId: string;
  nama: string;
  role: Role;
  /** True for the built-in demo accounts (no real authentication). */
  demo: boolean;
}

/** Built-in accounts for trying the app without a Supabase project. They are NOT real credentials. */
export const DEMO_USERS: Session[] = [
  { userId: "demo-petugas", nama: "Petugas Demo", role: "petugas", demo: true },
  { userId: "demo-validator", nama: "Validator Demo", role: "validator", demo: true },
  { userId: "demo-pimpinan", nama: "Pimpinan Demo", role: "pimpinan", demo: true },
  { userId: "demo-admin", nama: "Admin Demo", role: "admin", demo: true },
  { userId: "demo-system-admin", nama: "System Admin Demo", role: "system_admin", demo: true },
];

const KEY = "ashledger.session";
const EVENT = "ashledger:session";

function raw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function parseSession(text: string | null): Session | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as Partial<Session>;
    const roles: Role[] = ["petugas", "validator", "pimpinan", "admin", "system_admin"];
    if (typeof s.userId === "string" && typeof s.nama === "string" && roles.includes(s.role as Role)) {
      return { userId: s.userId, nama: s.nama, role: s.role as Role, demo: s.demo === true };
    }
  } catch {
    /* corrupted value: treat as signed out */
  }
  return null;
}

/** Synchronous read for non-React code (e.g. the local data layer). */
export function getSession(): Session | null {
  return typeof localStorage === "undefined" ? null : parseSession(raw());
}

export function setSession(s: Session): void {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** `ready` is false during server render and the first client render, so callers can avoid a flash of "signed out". */
export function useSession(): { session: Session | null; ready: boolean } {
  const text = useSyncExternalStore(subscribe, raw, () => undefined);
  const session = useMemo(() => (text === undefined ? null : parseSession(text)), [text]);
  return { session, ready: text !== undefined };
}
