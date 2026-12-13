import { KATEGORI_LABEL, type ComponentDraft } from "@/lib/calc/assess";
import type { FieldWajib } from "@/lib/schemas/kejadian";

const WAJIB_LABEL: Record<FieldWajib, string> = {
  jam: "jam kejadian",
  lat: "lintang",
  lng: "bujur",
  luasTerdampakM2: "luas terdampak",
  penyebab: "penyebab",
};

/** Names the required fields that are still blank, so the officer knows exactly what to fill or explain. */
export function describeWajibKosong(fields: FieldWajib[]): string {
  const names = fields.map((f) => WAJIB_LABEL[f]).join(", ");
  return `Belum terisi dan belum diberi alasan: ${names}. Buka langkah “Kejadian” untuk mengisinya, atau catat alasan mengapa tidak dapat diisi. Pengajuan tetap dapat dilakukan, tetapi record tidak dapat ditutup sebelum kolom tersebut dilengkapi.`;
}

const KURANG: Record<string, string> = {
  luas: "luas terdampak",
  kelas_bangunan: "kelas bangunan",
  umur_bangunan: "perkiraan umur bangunan",
  tingkat_kerusakan: "tingkat kerusakan",
  persen_manual: "persentase kerusakan (di luar pita yang dipilih)",
  nilai_sebelum: "nilai sebelum kejadian",
  nilai_sebelum_kurang_dari_kerugian: "nilai sebelum kejadian (lebih kecil dari kerugian)",
  alasan_tidak_ditaksir: "alasan tidak ditaksir",
  item: "minimal satu item",
};

/** Calm, specific description of what is still missing, in Indonesian. */
export function describeKurang(code: string): string {
  const [kind] = code.split(":");
  if (KURANG[code]) return KURANG[code];
  if (kind === "nama_item") return "nama item";
  if (kind === "jumlah") return "jumlah item";
  if (kind === "nilai") return "nilai pasar item";
  if (kind === "tingkat") return "tingkat kerusakan item";
  if (kind === "persen_manual") return "persentase kerusakan item (di luar pita yang dipilih)";
  return code;
}

/** Where in the wizard each missing item is filled, so the message can point to it. */
const KURANG_STEP: Record<string, string> = {
  luas: "Aset terdampak",
  kelas_bangunan: "Aset terdampak",
  umur_bangunan: "Aset terdampak",
  item: "Aset terdampak",
  tingkat_kerusakan: "Tingkat kerusakan",
  tingkat: "Tingkat kerusakan",
  persen_manual: "Tingkat kerusakan",
  alasan_tidak_ditaksir: "Aset terdampak",
};

/** "luas terdampak, kelas bangunan" for a list of codes from assessComponent(), without repeats. */
export function listKurang(kurang: string[]): string {
  const names = kurang.map(describeKurang);
  return [...new Set(names)].join(", ");
}

export function describeBelumSiap(
  code: string,
  components: ComponentDraft[],
  kurangOf?: (componentId: string) => string[],
): string {
  const [kind, id] = code.split(":");
  const name = (cid?: string) => {
    const c = components.find((x) => x.id === cid);
    return c ? KATEGORI_LABEL[c.kategori] : "Komponen";
  };
  switch (kind) {
    case "tanpa_komponen":
      return "Belum ada komponen. Tambahkan komponen, atau catat keputusan “tidak ditaksir” beserta alasannya.";
    case "lengkapi": {
      const kurang = kurangOf?.(id) ?? [];
      if (kurang.length === 0) return `${name(id)}: data penilaian belum lengkap.`;
      const steps = [...new Set(kurang.map((k) => KURANG_STEP[k.split(":")[0]] ?? KURANG_STEP[k] ?? "Aset terdampak"))];
      return `${name(id)}: belum diisi: ${listKurang(kurang)}. Buka langkah ${steps.map((s) => `“${s}”`).join(" dan ")}.`;
    }
    case "basis":
      return `${name(id)}: pilih basis penilaian.`;
    case "taksiran_wajib":
      return "Jenis objek ini wajib ditaksir, sedangkan semua komponen ditandai “Tidak ditaksir”. Di langkah “Aset terdampak”, ubah minimal satu komponen menjadi “Ditaksir”.";
    default:
      return code;
  }
}
