import { z } from "zod";

export const JENIS_OBJEK = [
  "bangunan_perumahan", "bangunan_industri", "bangunan_umum_dagang",
  "kendaraan_roda_kurang_4", "kendaraan_roda_4", "kendaraan_roda_lebih_4",
  "non_bangunan_alang_alang", "non_bangunan_sampah", "non_bangunan_lain_lain",
] as const;
export const PENYEBAB = ["api_terbuka", "listrik", "api_mekanik", "dalam_penyelidikan", "lainnya"] as const;

/** Fields that must be filled, or have a recorded reason, before a record can be closed. */
export const FIELD_WAJIB = ["jam", "lat", "lng", "luasTerdampakM2", "penyebab"] as const;
export type FieldWajib = (typeof FIELD_WAJIB)[number];

const nonNeg = z.number().finite().min(0);
const optionalNum = (schema: z.ZodNumber) => schema.nullable();

/** Step 1 (Kejadian). Blank required fields are allowed while drafting; they are tracked, not hidden. */
export const kejadianStepSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal wajib diisi."),
  jam: z.string().regex(/^\d{2}:\d{2}$/, "Format jam HH:MM.").nullable(),
  lat: optionalNum(z.number().min(-90, "Lintang antara -90 dan 90.").max(90, "Lintang antara -90 dan 90.")),
  lng: optionalNum(z.number().min(-180, "Bujur antara -180 dan 180.").max(180, "Bujur antara -180 dan 180.")),
  alamat: z.string().max(300),
  /** Required: the place is part of the record, and the kelurahan drives the land price reference (NJOP is per kelurahan). */
  kecamatan: z.string().trim().min(1, "Pilih kecamatan.").max(100),
  /** Travels in kejadian.meta, not a column. */
  kelurahan: z.string().trim().min(1, "Pilih kelurahan.").max(100),
  jenisObjek: z.enum(JENIS_OBJEK, { message: "Pilih jenis objek." }),
  penyebab: z.enum(PENYEBAB).nullable(),
  luasTerdampakM2: optionalNum(nonNeg),
  korbanLuka: z.number().int("Isi bilangan bulat.").min(0),
  korbanMeninggal: z.number().int("Isi bilangan bulat.").min(0),
  kolomTidakDiisi: z.record(z.string(), z.string()),
  /** Indirect losses (e.g. business interruption): noted only, never counted. */
  catatanTidakLangsung: z.string().max(2000, "Catatan paling banyak 2000 karakter."),
});
export type KejadianStep = z.infer<typeof kejadianStepSchema>;

export type StepErrors = Record<string, string>;

/** Validates step 1 and returns field -> message. Empty object means valid. */
export function validateKejadianStep(input: unknown): StepErrors {
  const r = kejadianStepSchema.safeParse(input);
  if (r.success) return {};
  const out: StepErrors = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/** Required fields that are blank and have no recorded reason. */
export function fieldWajibBelumLengkap(k: Pick<KejadianStep, FieldWajib | "kolomTidakDiisi">): FieldWajib[] {
  return FIELD_WAJIB.filter((f) => {
    const blank = k[f] === null || k[f] === undefined || k[f] === "";
    return blank && (k.kolomTidakDiisi[f] ?? "").trim() === "";
  });
}

export const nilaiRupiahSchema = z.number().int("Isi rupiah tanpa pecahan.").min(0);
