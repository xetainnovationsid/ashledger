import { z } from "zod";
import { KECAMATAN } from "../kecamatan";
import { jenisLabel, penyebabLabel } from "../labels";
import { JENIS_OBJEK, PENYEBAB } from "../schemas/kejadian";
import { extractJson } from "./description";

/**
 * Suggested form fields drawn from the officer's own free-text note (assistive only).
 *
 * Only descriptive incident fields can be suggested. Coordinates, affected area, damage levels and every money
 * value are deliberately not part of this: the officer measures and decides those. A suggestion never fills a
 * field by itself; the officer applies it field by field. Everything here is pure (no network, no DB).
 */

export const ISIAN_FIELDS = [
  "tanggal", "jam", "alamat", "kecamatan", "jenisObjek", "penyebab", "korbanLuka", "korbanMeninggal",
] as const;
export type IsianField = (typeof ISIAN_FIELDS)[number];

export const ISIAN_LABEL: Record<IsianField, string> = {
  tanggal: "Tanggal kejadian",
  jam: "Jam kejadian",
  alamat: "Alamat",
  kecamatan: "Kecamatan",
  jenisObjek: "Jenis objek",
  penyebab: "Penyebab",
  korbanLuka: "Korban luka",
  korbanMeninggal: "Korban meninggal dunia",
};

export type IsianSaran = {
  tanggal?: string;
  jam?: string;
  alamat?: string;
  kecamatan?: string;
  jenisObjek?: (typeof JENIS_OBJEK)[number];
  penyebab?: (typeof PENYEBAB)[number];
  korbanLuka?: number;
  korbanMeninggal?: number;
};

/** The part of the incident the suggestions refer to. */
export interface IsianTarget {
  tanggal: string;
  jam: string | null;
  alamat: string;
  kecamatan: string;
  jenisObjek: (typeof JENIS_OBJEK)[number];
  penyebab: (typeof PENYEBAB)[number] | null;
  korbanLuka: number;
  korbanMeninggal: number;
}

// ------------------------------------------------------------------ privacy

/**
 * Masks what is easy to recognise as personal before the note leaves the server: e-mail addresses, phone numbers
 * and long digit runs (ID numbers). Names cannot be found reliably this way and are NOT masked, so the officer is
 * told not to write them in the note.
 */
export function redactPersonal(text: string): { text: string; count: number } {
  let count = 0;
  const mask = () => {
    count += 1;
    return "[disamarkan]";
  };
  const out = text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, mask)
    // 16-digit ID number written in groups of four, with spaces or dashes
    .replace(/(?<!\d)\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}(?!\d)/g, mask)
    // mobile numbers: 08.., 628.., +628.., with spaces, dots or dashes between the digits
    .replace(/(?<!\d)(?:\+?62|0)[\s.-]?8[\d\s.-]{7,13}\d(?!\d)/g, mask)
    // landlines: area code starting with 0 (for example 031), optionally in brackets, then 6-8 digits
    .replace(/(?<!\d)\(?0\d{2,3}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?!\d)/g, mask)
    .replace(/(?<![\d])\d{9,}(?!\d)/g, mask);
  return { text: out, count };
}

// ------------------------------------------------------------------ parsing

const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** "22.40" or "9:5" style times are common in notes; the form wants HH:MM. */
function normalizeTime(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const m = v.trim().match(/^(\d{1,2})[.:](\d{2})$/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : v.trim();
}

function canonicalKecamatan(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().toLowerCase().replace(/^kec(amatan|\.)?\s+/, "");
  return KECAMATAN.find((c) => c.toLowerCase() === t) ?? null;
}

const count = z.coerce.number().int().min(0).max(1000);

export type ParseIsianResult = { ok: true; saran: IsianSaran } | { ok: false; reason: string };

/**
 * Reads the model reply. Each field is checked on its own: an invalid or absent value is dropped, never guessed,
 * so one bad field does not cost the officer the good ones. `today` (YYYY-MM-DD) rejects dates in the future.
 */
export function parseIsian(text: string, today: string): ParseIsianResult {
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch {
    return { ok: false, reason: "Balasan AI tidak dapat dibaca." };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: false, reason: "Balasan AI tidak sesuai format." };
  const o = raw as Record<string, unknown>;
  const present = (v: unknown) => v !== null && v !== undefined && !(typeof v === "string" && v.trim() === "");
  const saran: IsianSaran = {};

  if (present(o.tanggal) && typeof o.tanggal === "string") {
    const t = o.tanggal.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t) && isRealDate(t) && t <= today) saran.tanggal = t;
  }
  if (present(o.jam)) {
    const t = normalizeTime(o.jam);
    if (typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) saran.jam = t;
  }
  if (present(o.alamat) && typeof o.alamat === "string") {
    const t = o.alamat.trim();
    if (t.length >= 3 && t.length <= 200) saran.alamat = t;
  }
  const kec = canonicalKecamatan(o.kecamatan);
  if (kec) saran.kecamatan = kec;
  if (present(o.jenisObjek)) {
    const p = z.enum(JENIS_OBJEK).safeParse(o.jenisObjek);
    if (p.success) saran.jenisObjek = p.data;
  }
  if (present(o.penyebab)) {
    const p = z.enum(PENYEBAB).safeParse(o.penyebab);
    if (p.success) saran.penyebab = p.data;
  }
  for (const key of ["korbanLuka", "korbanMeninggal"] as const) {
    if (!present(o[key])) continue;
    const p = count.safeParse(o[key]);
    if (p.success) saran[key] = p.data;
  }
  return { ok: true, saran };
}

// ------------------------------------------------------------------ comparing with the form

export interface IsianEntry {
  field: IsianField;
  label: string;
  /** What the form holds now, as shown to the officer. */
  current: string;
  /** What the note suggests, as shown to the officer. */
  suggested: string;
  /** The value to write into the form when applied. */
  value: string | number;
  /**
   * True when the officer has already filled this field. Such a field is never overwritten unless the officer
   * ticks it on purpose, so the suggestion cannot silently replace their own entry.
   */
  occupied: boolean;
}

const BLANK = "Belum diisi";

/**
 * Compares the suggestion with the form. `tanggal` and `jenisObjek` start with default values, so a field that
 * still holds its default counts as not filled by the officer.
 */
export function buildEntries(k: IsianTarget, saran: IsianSaran, today: string): IsianEntry[] {
  const entries: IsianEntry[] = [];
  const add = (field: IsianField, current: string, suggested: string, value: string | number, occupied: boolean) => {
    if (current === suggested) return;
    entries.push({ field, label: ISIAN_LABEL[field], current: current || BLANK, suggested, value, occupied });
  };

  if (saran.tanggal !== undefined) add("tanggal", k.tanggal, saran.tanggal, saran.tanggal, k.tanggal !== today && k.tanggal !== "");
  if (saran.jam !== undefined) add("jam", k.jam ?? "", saran.jam, saran.jam, k.jam !== null && k.jam !== "");
  if (saran.alamat !== undefined) add("alamat", k.alamat, saran.alamat, saran.alamat, k.alamat.trim() !== "");
  if (saran.kecamatan !== undefined) add("kecamatan", k.kecamatan, saran.kecamatan, saran.kecamatan, k.kecamatan.trim() !== "");
  if (saran.jenisObjek !== undefined) {
    add("jenisObjek", jenisLabel(k.jenisObjek), jenisLabel(saran.jenisObjek), saran.jenisObjek, k.jenisObjek !== "bangunan_perumahan");
  }
  if (saran.penyebab !== undefined) {
    add("penyebab", k.penyebab ? penyebabLabel(k.penyebab) : "", penyebabLabel(saran.penyebab), saran.penyebab, k.penyebab !== null);
  }
  if (saran.korbanLuka !== undefined) add("korbanLuka", String(k.korbanLuka), String(saran.korbanLuka), saran.korbanLuka, k.korbanLuka > 0);
  if (saran.korbanMeninggal !== undefined) {
    add("korbanMeninggal", String(k.korbanMeninggal), String(saran.korbanMeninggal), saran.korbanMeninggal, k.korbanMeninggal > 0);
  }
  return entries;
}

/** The form patch for the entries the officer chose to apply. */
export function applyEntries(entries: IsianEntry[]): Partial<IsianTarget> {
  const patch: Record<string, string | number> = {};
  for (const e of entries) patch[e.field] = e.value;
  return patch as Partial<IsianTarget>;
}
