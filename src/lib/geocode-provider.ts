import type { GeocodeAddress } from "./geocode";

/**
 * Reverse geocoding through the public OpenStreetMap Nominatim service. Server side only. Sends the coordinate and a
 * generic client name (Nominatim's policy asks for one); never any user or record data. The public service is meant for
 * light use (about one request per second at most), which an officer pressing a button is; a busy deployment should point
 * GEOCODER_URL at its own instance.
 */
const DEFAULT_URL = "https://nominatim.openstreetmap.org/reverse";

export async function nominatimReverse(
  lat: number,
  lng: number,
  opts: { url?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<GeocodeAddress | null> {
  const url = new URL(opts.url ?? DEFAULT_URL);
  url.search = new URLSearchParams({
    format: "jsonv2", lat: String(lat), lon: String(lng), zoom: "18", addressdetails: "1", "accept-language": "id",
  }).toString();
  const res = await (opts.fetchImpl ?? fetch)(url, {
    headers: { "User-Agent": "Ashledger/1.0 (fire loss assessment, Surabaya)", Accept: "application/json" },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`geocoder_${res.status}`);
  const body = (await res.json()) as { address?: GeocodeAddress; error?: unknown };
  if (body.error || !body.address) return null;
  return body.address;
}
