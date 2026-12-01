import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

function errorRedirect(origin: string, message: string): NextResponse {
  const res = NextResponse.redirect(
    new URL(`/auth/callback?error=${encodeURIComponent(message)}`, origin),
  );
  res.cookies.delete({ name: "ashledger_oauth_state", path: "/api/auth/google" });
  res.cookies.delete({ name: "ashledger_oauth_nonce", path: "/api/auth/google" });
  return res;
}

/** Exchanges Google's OAuth code for an ID token and signs in to Supabase via signInWithIdToken. */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const params = request.nextUrl.searchParams;
  const oauthError = params.get("error_description") ?? params.get("error");
  if (oauthError) return errorRedirect(origin, oauthError);

  const code = params.get("code");
  const state = params.get("state");
  const savedState = request.cookies.get("ashledger_oauth_state")?.value;
  const rawNonce = request.cookies.get("ashledger_oauth_nonce")?.value;

  if (!code || !state || !savedState || state !== savedState || !rawNonce) {
    return errorRedirect(origin, "Sesi OAuth Google tidak valid atau kedaluwarsa. Silakan coba lagi.");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!clientId || !clientSecret || !supabaseUrl || !supabaseAnonKey) {
    return errorRedirect(origin, "Konfigurasi Google OAuth atau Supabase di server belum lengkap.");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return errorRedirect(origin, "Gagal menukar kode otorisasi Google.");
  }

  const tokenJson = (await tokenRes.json()) as { id_token?: string };
  if (!tokenJson.id_token) {
    return errorRedirect(origin, "Google tidak mengembalikan ID token.");
  }

  const response = NextResponse.redirect(new URL("/auth/callback", origin));
  response.cookies.delete({ name: "ashledger_oauth_state", path: "/api/auth/google" });
  response.cookies.delete({ name: "ashledger_oauth_nonce", path: "/api/auth/google" });

  const sb = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { error } = await sb.auth.signInWithIdToken({
    provider: "google",
    token: tokenJson.id_token,
    nonce: rawNonce,
  });

  if (error) {
    return errorRedirect(origin, `Gagal masuk ke Supabase: ${error.message}`);
  }

  return response;
}
