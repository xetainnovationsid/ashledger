import { authenticateBearer, supabaseAuthDeps } from "@/lib/ai/request-auth";
import { can } from "@/lib/auth/permissions";
import type { Role } from "@/lib/calc/status";
import { handleGeocode } from "@/lib/geocode-handler";
import { nominatimReverse } from "@/lib/geocode-provider";

/**
 * Fills the address, kecamatan and kelurahan for a coordinate. Anyone who may create incidents (see "kejadian.buat") may use it: the caller
 * sends their own Supabase access token. Answers directly and stores nothing.
 */
export const maxDuration = 15;

/** Same roles as creating an incident, so the helper is available wherever the form is. */
const CREATORS = (["petugas", "validator", "pimpinan", "admin", "system_admin"] as const satisfies readonly Role[]).filter((r) => can(r, "kejadian.buat"));

export async function POST(req: Request) {
  const authDeps = supabaseAuthDeps(process.env);
  if (!authDeps) return Response.json({ error: "supabase_belum_dikonfigurasi" }, { status: 503 });
  return handleGeocode(req, {
    authenticate: (r) => authenticateBearer(r, authDeps, CREATORS),
    reverse: (lat, lng) => nominatimReverse(lat, lng, { url: process.env.GEOCODER_URL || undefined }),
  });
}
