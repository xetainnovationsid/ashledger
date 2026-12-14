import { placeFromAddress, type GeocodeAddress, type PlaceGuess } from "./geocode";
import type { AuthResult } from "./ai/request-auth";

/**
 * Request handling for "fill the address from my coordinates", apart from the Next.js route so it can be tested with
 * fakes. Only signed-in officers can call it, only coordinates inside Surabaya are looked up, and only the coordinate
 * is sent to the geocoder: no name, account or record data. Nothing is stored or logged.
 */

/** Generous box around Kota Surabaya; anything outside is refused instead of being forwarded. */
export const SURABAYA_BOX = { latMin: -7.45, latMax: -7.05, lngMin: 112.5, lngMax: 112.95 } as const;

export interface GeocodeDeps {
  authenticate(req: Request): Promise<AuthResult>;
  /** The address of a coordinate, or null when the geocoder has none. Throws when the service cannot be reached. */
  reverse(lat: number, lng: number): Promise<GeocodeAddress | null>;
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function handleGeocode(req: Request, deps: GeocodeDeps): Promise<Response> {
  const auth = await deps.authenticate(req);
  if (!auth.ok) return json({ error: auth.status === 401 ? "belum_masuk" : "tidak_berwenang" }, auth.status);

  const raw = await req.text();
  if (raw.length > 200) return json({ error: "koordinat_tidak_valid" }, 413);
  let body: { lat?: unknown; lng?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return json({ error: "koordinat_tidak_valid" }, 400);
  }
  const { lat, lng } = body;
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return json({ error: "koordinat_tidak_valid" }, 400);
  }
  const b = SURABAYA_BOX;
  if (lat < b.latMin || lat > b.latMax || lng < b.lngMin || lng > b.lngMax) return json({ error: "di_luar_surabaya" }, 422);

  let address: GeocodeAddress | null;
  try {
    address = await deps.reverse(lat, lng);
  } catch {
    return json({ error: "layanan_gagal" }, 502);
  }
  const place: PlaceGuess = placeFromAddress(address);
  return json({ place });
}
