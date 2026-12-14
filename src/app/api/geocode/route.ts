import { authenticateBearer, supabaseAuthDeps } from "@/lib/ai/request-auth";
import { handleGeocode } from "@/lib/geocode-handler";
import { nominatimReverse } from "@/lib/geocode-provider";

/**
 * Fills the address, kecamatan and kelurahan for a coordinate. Signed-in officers (petugas, admin) only: the caller
 * sends their own Supabase access token. Answers directly and stores nothing.
 */
export const maxDuration = 15;

export async function POST(req: Request) {
  const authDeps = supabaseAuthDeps(process.env);
  if (!authDeps) return Response.json({ error: "supabase_belum_dikonfigurasi" }, { status: 503 });
  return handleGeocode(req, {
    authenticate: (r) => authenticateBearer(r, authDeps, ["petugas", "admin"]),
    reverse: (lat, lng) => nominatimReverse(lat, lng, { url: process.env.GEOCODER_URL || undefined }),
  });
}
