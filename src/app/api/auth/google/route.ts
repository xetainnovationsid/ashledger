import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/api/auth/google",
  maxAge: 600,
};

/** Initiates Google OAuth from our own origin so Google displays ashledger.xeta.biz.id instead of supabase.co. */
export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const origin = request.nextUrl.origin;

  if (!clientId) {
    return NextResponse.redirect(
      new URL(`/auth/callback?error=${encodeURIComponent("GOOGLE_CLIENT_ID belum dikonfigurasi.")}`, origin),
    );
  }

  const state = randomUUID();
  const rawNonce = randomUUID();
  const hashedNonce = createHash("sha256").update(rawNonce).digest("hex");

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", `${origin}/api/auth/google/callback`);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("nonce", hashedNonce);
  authUrl.searchParams.set("prompt", "select_account");

  const secure = request.nextUrl.protocol === "https:";
  const response = NextResponse.redirect(authUrl);
  response.cookies.set("ashledger_oauth_state", state, { ...COOKIE_OPTS, secure });
  response.cookies.set("ashledger_oauth_nonce", rawNonce, { ...COOKIE_OPTS, secure });
  return response;
}
