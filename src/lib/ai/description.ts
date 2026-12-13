import { z } from "zod";

/**
 * AI photo description (assistive only).
 *
 * The model reports what is VISIBLE in one photo, element by element. It never proposes a damage
 * level, a percentage or a rupiah value: the officer chooses the level and the basis, and the
 * validator checks it. Everything here is pure (no network, no DB) so it can be unit tested.
 */

export const ELEMENTS = ["atap", "dinding", "bukaan", "struktur"] as const;
export type Element = (typeof ELEMENTS)[number];

export const ELEMENT_LABEL: Record<Element, string> = {
  atap: "Atap",
  dinding: "Dinding",
  bukaan: "Pintu dan jendela",
  struktur: "Struktur",
};

/** 0 = not visible or no damage, 1 = partly damaged, 2 = severely damaged or destroyed. */
const rating = z.coerce.number().int().min(0).max(2);

export const COVERAGE = ["seluruh", "sebagian", "detail"] as const;

export const photoDescriptionSchema = z.object({
  temuan: z.array(z.string().trim().min(1).max(200)).max(5).default([]),
  atap: rating.default(0),
  dinding: rating.default(0),
  bukaan: rating.default(0),
  struktur: rating.default(0),
  /** 1 when any soot, scorch, char, melt or heat discoloration is visible. */
  jelaga: z.coerce.number().int().min(0).max(1).default(0),
  /** 0 = no building or remains visible, 1 = close-up detail only, 2 = most of a building or its rubble. */
  terlihat: z.coerce.number().int().min(0).max(2).default(0),
  cakupan: z.enum(COVERAGE).default("sebagian"),
});
export type PhotoDescription = z.infer<typeof photoDescriptionSchema>;

export type ParseResult = { ok: true; value: PhotoDescription } | { ok: false; reason: string };

/** Extract the JSON object from a model reply, tolerating code fences and surrounding text. */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Balasan tidak berisi objek JSON.");
  return JSON.parse(body.slice(start, end + 1));
}

export function parsePhotoDescription(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch {
    return { ok: false, reason: "Balasan AI tidak dapat dibaca." };
  }
  const parsed = photoDescriptionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "Balasan AI tidak sesuai format." };
  return { ok: true, value: parsed.data };
}

export type Reading =
  | { kind: "tidak_dinilai"; message: string }
  | { kind: "terbaca"; lines: string[]; findings: string[]; caution: string | null };

const RATING_TEXT = ["tidak tampak kerusakan", "rusak sebagian", "rusak berat atau hancur"] as const;

/**
 * Turn a description into neutral Indonesian text for the officer. Absence of visible damage is
 * never phrased as "no damage": one photo cannot show the whole structure.
 */
export function describeForOfficer(d: PhotoDescription): Reading {
  if (d.terlihat === 0) {
    return {
      kind: "tidak_dinilai",
      message: "Foto ini tidak memperlihatkan bangunan atau sisa bangunan, sehingga tidak dapat dinilai.",
    };
  }
  const lines = ELEMENTS.map((e) => `${ELEMENT_LABEL[e]}: ${RATING_TEXT[d[e]]}`);
  if (d.jelaga === 1) lines.push("Terlihat jelaga atau perubahan warna akibat panas.");
  const anyDamage = ELEMENTS.some((e) => d[e] > 0) || d.jelaga === 1;
  let caution: string | null = null;
  if (!anyDamage) {
    caution = "Pada foto ini tidak terlihat kerusakan. Bagian lain bangunan yang tidak terfoto belum tentu sama.";
  } else if (d.cakupan !== "seluruh") {
    caution = "Foto hanya memperlihatkan sebagian bangunan. Tambahkan foto sisi lain untuk gambaran menyeluruh.";
  }
  return { kind: "terbaca", lines, findings: d.temuan, caution };
}
