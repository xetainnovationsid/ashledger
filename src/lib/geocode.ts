/**
 * Turns the address a reverse geocoder returns for a coordinate into the form's own values: street, and the kecamatan and
 * kelurahan as they are spelled in our reference lists. A name that does not match a known place is left blank rather
 * than guessed, so the officer picks it. Pure; the network call lives in geocode-client.ts / the API route.
 */
import { KECAMATAN } from "./kecamatan";
import { kelurahanOf, placeKey } from "./land-reference";

/** The parts of an OpenStreetMap (Nominatim) address this app reads. */
export interface GeocodeAddress {
  road?: string;
  house_number?: string;
  village?: string;
  suburb?: string;
  quarter?: string;
  municipality?: string;
  city_district?: string;
  county?: string;
  [key: string]: unknown;
}

export interface PlaceGuess {
  alamat: string;
  kecamatan: string;
  kelurahan: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const stripPrefix = (s: string) => s.replace(/^(kecamatan|kec\.?|kelurahan|kel\.?|desa)\s+/i, "").trim();

function matchKecamatan(candidates: string[]): string {
  for (const c of candidates) {
    const key = placeKey(stripPrefix(c));
    const hit = key ? KECAMATAN.find((k) => placeKey(k) === key) : undefined;
    if (hit) return hit;
  }
  return "";
}

function matchKelurahan(kecamatan: string, candidates: string[]): string {
  const list = kelurahanOf(kecamatan);
  for (const c of candidates) {
    const key = placeKey(stripPrefix(c));
    const hit = key ? list.find((k) => placeKey(k) === key) : undefined;
    if (hit) return hit;
  }
  return "";
}

/** When only the kelurahan is recognised, its kecamatan if exactly one kecamatan has a kelurahan of that name. */
function kecamatanOfKelurahan(candidates: string[]): string {
  for (const c of candidates) {
    const key = placeKey(stripPrefix(c));
    if (!key) continue;
    const owners = KECAMATAN.filter((k) => kelurahanOf(k).some((x) => placeKey(x) === key));
    if (owners.length === 1) return owners[0];
  }
  return "";
}

export function placeFromAddress(a: GeocodeAddress | null | undefined): PlaceGuess {
  if (!a) return { alamat: "", kecamatan: "", kelurahan: "" };
  const kelCandidates = [str(a.village), str(a.suburb), str(a.quarter)].filter(Boolean);
  const kecCandidates = [str(a.municipality), str(a.city_district), str(a.county)].filter(Boolean);
  const kecamatan = matchKecamatan(kecCandidates) || kecamatanOfKelurahan(kelCandidates);
  const kelurahan = kecamatan ? matchKelurahan(kecamatan, kelCandidates) : "";
  const alamat = [str(a.road), str(a.house_number)].filter(Boolean).join(" ");
  return { alamat, kecamatan, kelurahan };
}
