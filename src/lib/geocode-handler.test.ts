import { describe, expect, it, vi } from "vitest";
import type { AuthResult } from "./ai/request-auth";
import { handleGeocode, type GeocodeDeps } from "./geocode-handler";
import { nominatimReverse } from "./geocode-provider";

const OK: AuthResult = { ok: true, userId: "u1", role: "petugas" };
const post = (body: unknown) => new Request("http://x/api/geocode", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const deps = (over: Partial<GeocodeDeps> = {}): GeocodeDeps => ({
  authenticate: async () => OK,
  reverse: async () => ({ road: "Jalan Kanginan I", village: "Ketabang", municipality: "Genteng" }),
  ...over,
});

describe("handleGeocode", () => {
  it("returns the matched place for a coordinate in Surabaya", async () => {
    const res = await handleGeocode(post({ lat: -7.2575, lng: 112.7521 }), deps());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ place: { alamat: "Jalan Kanginan I", kecamatan: "Genteng", kelurahan: "Ketabang" } });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("sends only the coordinate to the geocoder", async () => {
    const reverse = vi.fn(async () => null);
    await handleGeocode(post({ lat: -7.2575, lng: 112.7521, nama: "Budi", alamat: "rahasia" }), deps({ reverse }));
    expect(reverse).toHaveBeenCalledWith(-7.2575, 112.7521);
  });

  it("refuses callers who are not signed in or not allowed, without calling the geocoder", async () => {
    const reverse = vi.fn(async () => null);
    expect((await handleGeocode(post({ lat: -7.25, lng: 112.75 }), deps({ authenticate: async () => ({ ok: false, status: 401 }), reverse }))).status).toBe(401);
    expect((await handleGeocode(post({ lat: -7.25, lng: 112.75 }), deps({ authenticate: async () => ({ ok: false, status: 403 }), reverse }))).status).toBe(403);
    expect(reverse).not.toHaveBeenCalled();
  });

  it("rejects bad or out-of-area coordinates before any lookup", async () => {
    const reverse = vi.fn(async () => null);
    const d = deps({ reverse });
    expect((await handleGeocode(post("not json"), d)).status).toBe(400);
    expect((await handleGeocode(post({ lat: "x", lng: 1 }), d)).status).toBe(400);
    expect((await handleGeocode(post({ lat: null, lng: null }), d)).status).toBe(400);
    expect((await handleGeocode(post({ lat: -6.2, lng: 106.8 }), d)).status).toBe(422); // Jakarta
    expect((await handleGeocode(post({ x: "a".repeat(300) }), d)).status).toBe(413);
    expect(reverse).not.toHaveBeenCalled();
  });

  it("answers 502 when the geocoder fails and an empty place when it knows nothing", async () => {
    expect((await handleGeocode(post({ lat: -7.25, lng: 112.75 }), deps({ reverse: async () => { throw new Error("down"); } }))).status).toBe(502);
    const res = await handleGeocode(post({ lat: -7.25, lng: 112.75 }), deps({ reverse: async () => null }));
    expect((await res.json()).place).toEqual({ alamat: "", kecamatan: "", kelurahan: "" });
  });
});

describe("nominatimReverse", () => {
  it("asks for Indonesian address details with a generic client name and returns the address", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ address: { village: "Ketabang" } })) as unknown as typeof fetch;
    const a = await nominatimReverse(-7.2575, 112.7521, { fetchImpl });
    expect(a).toEqual({ village: "Ketabang" });
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [URL, RequestInit];
    expect(url.searchParams.get("lat")).toBe("-7.2575");
    expect(url.searchParams.get("accept-language")).toBe("id");
    expect(String((init.headers as Record<string, string>)["User-Agent"])).toMatch(/^Ashledger\//);
  });

  it("returns null when there is no address and throws on an HTTP error", async () => {
    expect(await nominatimReverse(-7.25, 112.75, { fetchImpl: (async () => Response.json({ error: "Unable to geocode" })) as typeof fetch })).toBeNull();
    await expect(nominatimReverse(-7.25, 112.75, { fetchImpl: (async () => new Response("x", { status: 429 })) as typeof fetch })).rejects.toThrow("geocoder_429");
  });
});
