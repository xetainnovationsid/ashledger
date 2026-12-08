"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSession, setSession, type Session } from "../auth/session";
import type { Role } from "../calc/status";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True once a Supabase project is configured in .env.local. Without it the app runs in local/demo mode. */
export const supabaseConfigured = Boolean(url && key);

let client: ReturnType<typeof createBrowserClient> | null = null;
export function supabaseBrowser() {
  if (!url || !key) throw new Error("Supabase belum dikonfigurasi (lihat .env.example).");
  return (client ??= createBrowserClient(url, key));
}

/**
 * Email + password sign-in against Supabase Auth, then reads the role from `profiles`.
 * NOTE: not exercised yet (no Supabase project exists); the role is only used to shape the UI,
 * the database enforces access with RLS based on the same profiles row.
 */
export async function signInWithPassword(
  email: string,
  password: string,
  captchaToken?: string,
): Promise<Session> {
  const sb = supabaseBrowser();
  const { data, error } = await sb.auth.signInWithPassword({
    email,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error || !data.user) throw new Error("Email atau kata sandi tidak sesuai.");
  const { data: profile, error: pErr } = await sb.from("profiles").select("nama, role").eq("id", data.user.id).single();
  if (pErr || !profile) throw new Error("Profil pengguna belum tersedia. Hubungi admin.");
  return { userId: data.user.id, nama: profile.nama || email, role: profile.role as Role, demo: false };
}

export async function signInWithGoogle(): Promise<void> {
  // Full browser navigation required so /api/auth/google can 307-redirect to accounts.google.com.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/api/auth/google");
}

const pendingExchange = new Map<string, Promise<Session>>();

/** Completes the PKCE OAuth redirect and maps the Supabase user + profile row into Ashledger's Session. */
export async function completeOAuthSignIn(code: string | null): Promise<Session> {
  const key = code ?? "__no_code__";
  const existing = pendingExchange.get(key);
  if (existing) return existing;

  const task = (async (): Promise<Session> => {
    const sb = supabaseBrowser();
    // `@supabase/ssr` may already have exchanged the code automatically on client init;
    // check getUser() first before consuming the one-time PKCE code.
    let { data, error: uErr } = await sb.auth.getUser();
    if ((!data.user || uErr) && code) {
      const { error } = await sb.auth.exchangeCodeForSession(code);
      if (error) {
        throw new Error(`Sesi Google tidak valid atau kedaluwarsa (${error.message}). Silakan coba masuk lagi.`);
      }
      const res = await sb.auth.getUser();
      data = res.data;
      uErr = res.error;
    }
    if (uErr || !data.user) throw new Error("Akun Google belum terautentikasi.");
    const { data: profile, error: pErr } = await sb.from("profiles").select("nama, role").eq("id", data.user.id).single();
    if (pErr || !profile) throw new Error("Profil pengguna belum tersedia. Pastikan trigger database sudah aktif.");
    const meta = data.user.user_metadata as { full_name?: string; name?: string } | undefined;
    const nama = profile.nama || meta?.full_name || meta?.name || data.user.email || "Pengguna";
    return { userId: data.user.id, nama, role: profile.role as Role, demo: false };
  })();

  pendingExchange.set(key, task);
  try {
    return await task;
  } finally {
    pendingExchange.delete(key);
  }
}

export async function signOut(): Promise<void> {
  if (supabaseConfigured) await supabaseBrowser().auth.signOut();
}

/** Syncs the cached local session role/name with `profiles` so role updates take effect without relogging. */
export async function refreshSessionRole(): Promise<void> {
  if (!supabaseConfigured || typeof navigator === "undefined" || !navigator.onLine) return;
  const session = getSession();
  if (!session || session.demo) return;
  const sb = supabaseBrowser();
  const { data: profile, error } = await sb.from("profiles").select("nama, role").eq("id", session.userId).single();
  if (error || !profile) return;
  const nextNama = profile.nama || session.nama;
  const nextRole = profile.role as Role;
  if (nextNama !== session.nama || nextRole !== session.role) {
    setSession({ ...session, nama: nextNama, role: nextRole });
  }
}
