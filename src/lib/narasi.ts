import { KATEGORI_LABEL } from "./calc/assess";
import type { Ringkasan } from "./calc/summary";
import { jenisLabel, penyebabLabel } from "./labels";
import { formatRupiah } from "./money";

/**
 * Draft narrative for a report, assembled from the officer's own entries and the computed range.
 *
 * This is a fixed template, not a language model: the same data always gives the same text, nothing can be added
 * that the officer did not enter, and nothing leaves the device. A figure is only ever stated as a range with its
 * validation state, and a field left blank is said to be blank (with the recorded reason), never filled in.
 * Pure: no network, no DB.
 */

export interface NarasiInput {
  tanggal: string;
  jam: string | null;
  alamat: string;
  kecamatan: string;
  jenisObjek: string;
  penyebab: string | null;
  luasTerdampakM2: number | null;
  korbanLuka: number;
  korbanMeninggal: number;
  penilai: string;
  taksirCepat: boolean;
  kolomTidakDiisi: Record<string, string>;
}

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function tanggalIndonesia(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const bulan = BULAN[Number(m[2]) - 1];
  return bulan ? `${Number(m[3])} ${bulan} ${m[1]}` : iso;
}

const reasonOf = (k: NarasiInput, f: string) => (k.kolomTidakDiisi[f] ?? "").trim();
const withReason = (k: NarasiInput, f: string, base: string) => {
  const r = reasonOf(k, f);
  return r ? `${base} (alasan tercatat: ${r})` : base;
};
const rentang = (min: number, max: number) => (min === max ? formatRupiah(min) : `${formatRupiah(min)} sampai ${formatRupiah(max)}`);

export function buildNarasi(k: NarasiInput, ringkasan: Ringkasan): string {
  const paragraf: string[] = [];

  // 1. what happened, when and where
  const jam = k.jam ? ` pukul ${k.jam.replace(":", ".")}` : "";
  const tempat = [k.alamat.trim(), k.kecamatan.trim() ? `Kecamatan ${k.kecamatan.trim()}` : ""].filter(Boolean).join(", ");
  const kapan = `Pada ${tanggalIndonesia(k.tanggal)}${jam}`;
  paragraf.push(
    `${kapan} terjadi kebakaran pada objek ${jenisLabel(k.jenisObjek).toLowerCase()} ${tempat ? `di ${tempat}` : "di lokasi yang alamatnya belum dicatat"}.` +
      (k.jam ? "" : ` ${withReason(k, "jam", "Jam kejadian belum diisi")}.`),
  );

  // 2. cause, extent, casualties
  const sebab = k.penyebab === null
    ? withReason(k, "penyebab", "Penyebab belum ditentukan")
    : k.penyebab === "dalam_penyelidikan"
      ? "Penyebab masih dalam penyelidikan"
      : `Penyebab yang dicatat: ${penyebabLabel(k.penyebab).toLowerCase()}`;
  const luas = k.luasTerdampakM2 === null
    ? withReason(k, "luasTerdampakM2", "Luas terdampak belum diisi")
    : `Luas terdampak diperkirakan ${k.luasTerdampakM2} m²`;
  paragraf.push(`${sebab}. ${luas}. Korban luka: ${k.korbanLuka} orang; korban meninggal dunia: ${k.korbanMeninggal} orang (sesuai isian).`);

  // 3. the loss, always a range and always with its validation state
  const t = ringkasan.total;
  if (t.jumlahDitaksir === 0) {
    paragraf.push("Belum ada komponen yang ditaksir, sehingga perkiraan kerugian materiil belum dapat dinyatakan.");
  } else {
    const baris = [
      `Perkiraan kerugian materiil berupa rentang ${rentang(t.kerugian.min, t.kerugian.max)}, dengan nilai tengah ${formatRupiah(t.kerugian.tengah)}.`,
    ];
    for (const g of ringkasan.kelompok.filter((x) => x.jumlahDitaksir > 0)) {
      baris.push(`${g.label}: rentang ${rentang(g.kerugian.min, g.kerugian.max)}.`);
    }
    baris.push(
      t.final !== null
        ? `Nilai final yang telah ditetapkan validator: ${formatRupiah(t.final)}.`
        : "Angka ini adalah perkiraan awal dan belum divalidasi.",
    );
    if (k.taksirCepat) baris.push("Penilaian memakai taksiran cepat di lokasi dan wajib ditinjau validator.");
    paragraf.push(baris.join(" "));
  }

  // 4. what was deliberately not assessed
  if (ringkasan.tidakDitaksir.length > 0) {
    const items = ringkasan.tidakDitaksir.map((x) => `${KATEGORI_LABEL[x.kategori]} (${x.alasan.trim() || "alasan belum diisi"})`);
    paragraf.push(`Komponen yang sengaja tidak ditaksir dan dicatat terpisah: ${items.join("; ")}.`);
  }

  paragraf.push(`Penilaian dicatat oleh ${k.penilai.trim() || "petugas yang belum tercatat"}.`);
  return paragraf.join("\n\n");
}
