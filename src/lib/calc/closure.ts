/** Required-field and validation checks before a record can be validated or closed. Mirrors SQL kejadian_masalah(). */

export const REQUIRED_FIELDS = ["jam", "lat", "lng", "luas_terdampak_m2", "penyebab"] as const;
export type RequiredField = (typeof REQUIRED_FIELDS)[number];

export interface ClosureIncident {
  jam: string | null;
  lat: number | null;
  lng: number | null;
  luas_terdampak_m2: number | null;
  penyebab: string | null;
  /** Recorded reasons for blank required fields: { column: reason }. */
  kolom_tidak_diisi: Record<string, string>;
  pendataan_berlanjut: boolean;
}

export interface ClosureComponent {
  id: string;
  keputusan: "ditaksir" | "tidak_ditaksir";
  nilai_final: number | null;
}

export interface ClosureResult {
  siap: boolean;
  masalah: string[];
}

export function checkClosure(
  incident: ClosureIncident,
  components: ClosureComponent[],
  opts: { tutup: boolean; taksiranWajib: boolean },
): ClosureResult {
  const masalah: string[] = [];

  for (const f of REQUIRED_FIELDS) {
    const blank = incident[f] === null || incident[f] === undefined;
    const reason = (incident.kolom_tidak_diisi[f] ?? "").trim();
    if (blank && reason === "") masalah.push(`kolom_wajib:${f}`);
  }

  if (components.length === 0) masalah.push("tanpa_komponen_kerugian");
  const ditaksir = components.filter((c) => c.keputusan === "ditaksir");
  if (opts.taksiranWajib && ditaksir.length === 0) masalah.push("taksiran_wajib");
  for (const c of ditaksir) {
    if (c.nilai_final === null) masalah.push(`nilai_final_belum_divalidasi:${c.id}`);
  }
  if (opts.tutup && incident.pendataan_berlanjut) masalah.push("masih_dalam_pendataan");

  return { siap: masalah.length === 0, masalah };
}

const LABELS: Record<string, string> = {
  jam: "Jam kejadian",
  lat: "Koordinat (lintang)",
  lng: "Koordinat (bujur)",
  luas_terdampak_m2: "Luas terdampak",
  penyebab: "Penyebab",
};

/** Calm, plain-Indonesian message for a masalah code. */
export function describeMasalah(code: string): string {
  const [kind, arg] = code.split(":");
  switch (kind) {
    case "kolom_wajib":
      return `${LABELS[arg] ?? arg} belum diisi. Isi datanya, atau catat alasan mengapa tidak dapat diisi.`;
    case "tanpa_komponen_kerugian":
      return "Belum ada komponen penilaian. Tambahkan komponen, atau catat keputusan “tidak ditaksir” beserta alasannya.";
    case "taksiran_wajib":
      return "Jenis objek ini wajib ditaksir menurut aturan yang berlaku.";
    case "nilai_final_belum_divalidasi":
      return "Ada komponen yang nilai finalnya belum divalidasi.";
    case "masih_dalam_pendataan":
      return "Data kerugian masih dalam pendataan. Lengkapi dan tandai selesai sebelum menutup.";
    default:
      return code;
  }
}

/** Follow-up reminder for records still being collected. Computed from dates, no scheduler needed. */
export function reminderState(
  incident: { pendataan_berlanjut: boolean; tindak_lanjut_tanggal: string | null },
  today: string,
): "tidak_ada" | "mendatang" | "jatuh_tempo" {
  if (!incident.pendataan_berlanjut || !incident.tindak_lanjut_tanggal) return "tidak_ada";
  return incident.tindak_lanjut_tanggal <= today ? "jatuh_tempo" : "mendatang";
}
