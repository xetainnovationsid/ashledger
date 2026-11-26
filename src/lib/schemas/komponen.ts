import { z } from "zod";
import { persenInPita } from "../calc/reference";
import type { DamageRangeBp } from "../calc/types";

/** Damage percentage in basis points (10000 = 100%). */
export const persenBpSchema = z.number().int("Isi persentase dengan paling banyak dua desimal.").min(0, "Persentase tidak boleh negatif.").max(10000, "Persentase tidak boleh lebih dari 100%.");

/** Value before the incident, in whole rupiah. Null = use the computed value. */
export const nilaiSebelumSchema = z
  .number()
  .int("Isi rupiah tanpa pecahan.")
  .min(0, "Nilai tidak boleh negatif.")
  .nullable();

/** Indirect losses are only noted; never part of a total. */
export const catatanTidakLangsungSchema = z.string().max(2000, "Catatan paling banyak 2000 karakter.");

/** The officer's own percentage must lie inside the chosen band. Null = use the band's default middle. */
export function persenManualSchema(band: DamageRangeBp) {
  return persenBpSchema.nullable().superRefine((v, ctx) => {
    if (v !== null && !persenInPita(band, v)) {
      ctx.addIssue({
        code: "custom",
        message: `Persentase harus di antara ${band.min / 100}% dan ${band.max / 100}% sesuai pita yang dipilih.`,
      });
    }
  });
}

/** Calm, specific message for an invalid manual percentage, or null when it is fine. */
export function validatePersenManual(band: DamageRangeBp, persenBp: number | null): string | null {
  const r = persenManualSchema(band).safeParse(persenBp);
  return r.success ? null : r.error.issues[0].message;
}

export function validateNilaiSebelum(value: number | null): string | null {
  const r = nilaiSebelumSchema.safeParse(value);
  return r.success ? null : r.error.issues[0].message;
}
