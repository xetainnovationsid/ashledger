/** Build public verification URL from token. Throws Error if baseUrl or token is empty. */
export function buildVerifikasiUrl(baseUrl: string, token: string): string {
  if (!baseUrl) throw new Error("baseUrl cannot be empty");
  if (!token) throw new Error("token cannot be empty");
  // Remove all trailing slashes from baseUrl
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/verifikasi?t=${encodeURIComponent(token)}`;
}

/**
 * Extract base URL for verification links.
 * Priority: NEXT_PUBLIC_APP_URL (trimmed, all trailing slashes removed),
 * then window.location.origin if not localhost/127.0.0.1/[::1],
 * otherwise null.
 */
export function getBaseUrl(): string | null {
  // Priority 1: env var
  let env = process.env.NEXT_PUBLIC_APP_URL;
  if (env) {
    env = env.trim().replace(/\/+$/, "");
    if (env) return env;
  }

  // Priority 2: window.location.origin, but not on localhost
  if (typeof window !== "undefined") {
    const origin = window.location.origin;
    const hostname = window.location.hostname;
    // Exclude localhost, 127.0.0.1, [::1]
    if (hostname !== "localhost" && hostname !== "127.0.0.1" && hostname !== "[::1]" && hostname !== "::1") {
      return origin;
    }
  }

  return null;
}
