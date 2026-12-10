import { z } from "zod";

export const STATUS_KEPEGAWAIAN = ["pns", "pppk", "non_asn"] as const;
export type StatusKepegawaian = (typeof STATUS_KEPEGAWAIAN)[number];

export const STATUS_KEPEGAWAIAN_LABEL: Record<StatusKepegawaian, string> = {
  pns: "PNS",
  pppk: "PPPK",
  non_asn: "Non-ASN",
};

/** Editable profile fields exactly as the form holds them: every value is a string, blank means "not filled". */
export interface ProfilForm {
  nama: string;
  nip: string;
  jabatan: string;
  pangkat_golongan: string;
  status_kepegawaian: string;
  unit_kerja: string;
  telepon: string;
}

export const EMPTY_PROFIL_FORM: ProfilForm = {
  nama: "",
  nip: "",
  jabatan: "",
  pangkat_golongan: "",
  status_kepegawaian: "",
  unit_kerja: "",
  telepon: "",
};

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter.`)
    .transform((v) => (v === "" ? null : v));

export const profilSchema = z.object({
  nama: z.string().trim().min(1, "Nama tidak boleh kosong.").max(120, "Nama maksimal 120 karakter."),
  nip: z
    .string()
    .transform((v) => v.replace(/\s+/g, ""))
    .refine((v) => v === "" || /^\d{18}$/.test(v), "NIP terdiri dari 18 angka.")
    .transform((v) => (v === "" ? null : v)),
  jabatan: optionalText(120, "Jabatan"),
  pangkat_golongan: optionalText(60, "Pangkat/golongan"),
  status_kepegawaian: z
    .string()
    .trim()
    .refine((v) => v === "" || (STATUS_KEPEGAWAIAN as readonly string[]).includes(v), "Pilih status kepegawaian yang tersedia.")
    .transform((v) => (v === "" ? null : (v as StatusKepegawaian))),
  unit_kerja: optionalText(120, "Bidang/unit kerja"),
  telepon: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[0-9+() -]{6,20}$/.test(v), "Nomor telepon hanya berisi angka, spasi, +, - dan tanda kurung (6–20 karakter).")
    .transform((v) => (v === "" ? null : v)),
});

export type ProfilData = z.output<typeof profilSchema>;

export type ProfilParseResult =
  | { ok: true; data: ProfilData }
  | { ok: false; errors: Partial<Record<keyof ProfilForm, string>> };

/** Validates the form values; the same schema is used for the demo store and before calling the server. */
export function parseProfil(form: ProfilForm): ProfilParseResult {
  const res = profilSchema.safeParse(form);
  if (res.success) return { ok: true, data: res.data };
  const errors: Partial<Record<keyof ProfilForm, string>> = {};
  for (const issue of res.error.issues) {
    const key = issue.path[0] as keyof ProfilForm | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

/** Stored profile as the app reads it (null = not filled in). */
export interface ProfilRecord {
  nama: string;
  nip: string | null;
  jabatan: string | null;
  pangkat_golongan: string | null;
  status_kepegawaian: StatusKepegawaian | null;
  unit_kerja: string | null;
  telepon: string | null;
}

export function profilToForm(p: ProfilRecord): ProfilForm {
  return {
    nama: p.nama,
    nip: p.nip ?? "",
    jabatan: p.jabatan ?? "",
    pangkat_golongan: p.pangkat_golongan ?? "",
    status_kepegawaian: p.status_kepegawaian ?? "",
    unit_kerja: p.unit_kerja ?? "",
    telepon: p.telepon ?? "",
  };
}

/** Up to two initials for the avatar fallback. */
export function initials(nama: string): string {
  const parts = nama.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}
