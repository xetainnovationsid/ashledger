"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Session } from "../auth/session";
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
export async function signInWithPassword(email: string, password: string): Promise<Session> {
  const sb = supabaseBrowser();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error("Email atau kata sandi tidak sesuai.");
  const { data: profile, error: pErr } = await sb.from("profiles").select("nama, role").eq("id", data.user.id).single();
  if (pErr || !profile) throw new Error("Profil pengguna belum tersedia. Hubungi admin.");
  return { userId: data.user.id, nama: profile.nama || email, role: profile.role as Role, demo: false };
}

export async function signOut(): Promise<void> {
  if (supabaseConfigured) await supabaseBrowser().auth.signOut();
}
