import { createClient } from "@supabase/supabase-js";
import type { Role } from "../calc/status";

/**
 * Identifies the signed-in user behind a request that carries their Supabase access token
 * (Authorization: Bearer <token>). The token is verified by Supabase Auth, and the role is read from `profiles`
 * with that same token, so row-level security applies. A role claimed by the client is never trusted.
 */

export type AuthResult =
  | { ok: true; userId: string; role: Role }
  | { ok: false; status: 401 | 403 };

export interface AuthDeps {
  getUser(token: string): Promise<{ id: string } | null>;
  getProfile(token: string, userId: string): Promise<{ role: string; dinonaktifkan_pada: string | null } | null>;
}

export async function authenticateBearer(req: Request, deps: AuthDeps, allowed: readonly Role[]): Promise<AuthResult> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return { ok: false, status: 401 };
  let user: { id: string } | null = null;
  try {
    user = await deps.getUser(token);
  } catch {
    user = null;
  }
  if (!user) return { ok: false, status: 401 };
  let profile: Awaited<ReturnType<AuthDeps["getProfile"]>> = null;
  try {
    profile = await deps.getProfile(token, user.id);
  } catch {
    profile = null;
  }
  if (!profile || profile.dinonaktifkan_pada) return { ok: false, status: 403 };
  if (!(allowed as readonly string[]).includes(profile.role)) return { ok: false, status: 403 };
  return { ok: true, userId: user.id, role: profile.role as Role };
}

export function supabaseAuthDeps(env: Record<string, string | undefined> = process.env): AuthDeps | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const scoped = (token: string) =>
    createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  return {
    async getUser(token) {
      const { data, error } = await scoped(token).auth.getUser(token);
      return error || !data.user ? null : { id: data.user.id };
    },
    async getProfile(token, userId) {
      const sb = scoped(token);
      const full = await sb.from("profiles").select("role, dinonaktifkan_pada").eq("id", userId).maybeSingle();
      if (!full.error && full.data) return full.data as { role: string; dinonaktifkan_pada: string | null };
      // Same fallback the sign-in uses when the deactivation column does not exist yet.
      const basic = await sb.from("profiles").select("role").eq("id", userId).maybeSingle();
      return basic.error || !basic.data ? null : { role: (basic.data as { role: string }).role, dinonaktifkan_pada: null };
    },
  };
}
