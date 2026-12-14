/**
 * Maps local records to database rows and back. Pure.
 * Database columns follow supabase/migrations; anything the schema has no column for travels in `kejadian.meta`
 * and in `komponen_kerugian.rincian.draft` (the officer's full input, so a record can be rebuilt on another device).
 */
import type { ComponentDraft } from "../calc/assess";
import { emptyKejadian, type KejadianLocal, type StatusLokal } from "../db/local";

export interface KejadianRow {
  id: string;
  sync_revision?: number;
  tanggal: string;
  jam: string | null;
  lat: number | null;
  lng: number | null;
  alamat: string;
  kecamatan: string;
  jenis_objek: string;
  penyebab: string | null;
  luas_terdampak_m2: number | null;
  korban_luka: number;
  korban_meninggal: number;
  nilai_aset_diselamatkan: number | null;
  /** Indirect losses: a note only, never counted. */
  catatan_kerugian_tidak_langsung: string;
  kolom_tidak_diisi: Record<string, string>;
  status: StatusLokal;
  catatan_pengembalian: string | null;
  pendataan_berlanjut: boolean;
  tindak_lanjut_tanggal: string | null;
  is_dummy: boolean;
  dibuat_oleh: string | null;
  meta: {
    taksirCepat: boolean;
    penilai: string;
    penilaiId: string | null;
    snapshot: KejadianLocal["snapshot"];
    kelurahan?: string;
  };
}

export interface KomponenRow {
  id: string;
  kejadian_id: string;
  kategori: string;
  deskripsi: string;
  keputusan: "ditaksir" | "tidak_ditaksir";
  alasan_tidak_ditaksir: string | null;
  basis_penilaian: string | null;
  nilai_awal: number | null;
  nilai_min: number | null;
  nilai_max: number | null;
  /** Value before the incident (computed or manual) at submission. */
  nilai_sebelum_kejadian: number | null;
  nilai_sebelum_manual: boolean;
  nilai_final: number | null;
  alasan_revisi: string | null;
  penilai: string | null;
  validator: string | null;
  validator_nama: string | null;
  tanggal_validasi: string | null;
  sumber_pembanding: string | null;
  nilai_pembanding: number | null;
  status_verifikasi: "keterangan_pemilik" | "terverifikasi";
  taksir_cepat: boolean;
  rincian: { draft: ComponentDraft; hasil: unknown[] };
}

export interface RemoteBundle {
  row: KejadianRow;
  komponen: KomponenRow[];
  /** Opaque version marker: changes whenever the incident or any of its components changes on the server. */
  stamp: string;
  serverRevision: number;
}

const COLUMN_OF: Record<string, string> = { luasTerdampakM2: "luas_terdampak_m2" };
const FIELD_OF = Object.fromEntries(Object.entries(COLUMN_OF).map(([a, b]) => [b, a]));

/** Recorded reasons for blank fields: local keys are camelCase, the database uses column names. */
export const kolomToSql = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [COLUMN_OF[k] ?? k, v]));
export const kolomFromSql = (m: Record<string, string>) => Object.fromEntries(Object.entries(m ?? {}).map(([k, v]) => [FIELD_OF[k] ?? k, v]));

const isUuid = (s: string | null | undefined): s is string => !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export function toKejadianRow(k: KejadianLocal): KejadianRow {
  return {
    id: k.id, tanggal: k.tanggal, jam: k.jam, lat: k.lat, lng: k.lng, alamat: k.alamat, kecamatan: k.kecamatan,
    jenis_objek: k.jenisObjek, penyebab: k.penyebab, luas_terdampak_m2: k.luasTerdampakM2,
    korban_luka: k.korbanLuka, korban_meninggal: k.korbanMeninggal, nilai_aset_diselamatkan: k.nilaiAsetDiselamatkan,
    catatan_kerugian_tidak_langsung: k.catatanTidakLangsung,
    kolom_tidak_diisi: kolomToSql(k.kolomTidakDiisi), status: k.status, catatan_pengembalian: k.catatanPengembalian,
    pendataan_berlanjut: k.pendataanBerlanjut, tindak_lanjut_tanggal: k.tindakLanjutTanggal, is_dummy: k.isDummy,
    dibuat_oleh: isUuid(k.dibuatOleh) ? k.dibuatOleh : null,
    meta: { taksirCepat: k.taksirCepat, penilai: k.penilai, penilaiId: k.penilaiId, snapshot: k.snapshot, kelurahan: k.kelurahan },
  };
}

/**
 * Component rows. Final values and validator fields are NOT included: only a reviewer sets them, through a
 * separate call, and the database stamps who and when.
 */
export function toKomponenRows(k: KejadianLocal): KomponenRow[] {
  return k.komponen.map((c) => {
    const s = k.snapshot?.komponen.find((x) => x.id === c.id);
    const ditaksir = c.keputusan === "ditaksir";
    return {
      id: c.id, kejadian_id: k.id, kategori: c.kategori, deskripsi: c.deskripsi, keputusan: c.keputusan,
      alasan_tidak_ditaksir: ditaksir ? null : c.alasanTidakDitaksir.trim(),
      basis_penilaian: ditaksir ? c.basis : null,
      nilai_awal: ditaksir ? (s?.nilaiAwal ?? null) : null, nilai_min: ditaksir ? (s?.nilaiMin ?? null) : null, nilai_max: ditaksir ? (s?.nilaiMax ?? null) : null,
      nilai_sebelum_kejadian: ditaksir ? (s?.nilaiSebelum ?? null) : null,
      nilai_sebelum_manual: ditaksir && c.nilaiSebelumManual != null,
      nilai_final: null, alasan_revisi: null,
      penilai: ditaksir && isUuid(k.penilaiId) ? k.penilaiId : null,
      validator: null, validator_nama: null, tanggal_validasi: null,
      sumber_pembanding: c.sumberPembanding || null, nilai_pembanding: c.nilaiPembanding,
      status_verifikasi: s?.statusVerifikasi ?? "keterangan_pemilik", taksir_cepat: k.taksirCepat,
      rincian: { draft: { ...c, nilaiFinal: null, alasanRevisi: "", validatorId: null, validatorNama: null, tanggalValidasi: null }, hasil: s?.rincian ?? [] },
    };
  });
}

/** Rebuilds a local record from server rows. Local-only fields (wizard step, photos) are preserved from `base`. */
export function fromBundle(b: RemoteBundle, base?: KejadianLocal | null): KejadianLocal {
  const r = b.row;
  const start = base ?? emptyKejadian();
  const komponen: ComponentDraft[] = b.komponen.map((row) => ({
    ...row.rincian.draft,
    nilaiFinal: row.nilai_final,
    alasanRevisi: row.alasan_revisi ?? "",
    validatorId: row.validator,
    validatorNama: row.validator_nama,
    tanggalValidasi: row.tanggal_validasi,
  }));
  return {
    ...start,
    id: r.id, tanggal: r.tanggal, jam: r.jam ? r.jam.slice(0, 5) : null, lat: r.lat, lng: r.lng,
    alamat: r.alamat, kecamatan: r.kecamatan, jenisObjek: r.jenis_objek as KejadianLocal["jenisObjek"],
    penyebab: r.penyebab as KejadianLocal["penyebab"], luasTerdampakM2: r.luas_terdampak_m2 === null ? null : Number(r.luas_terdampak_m2),
    korbanLuka: r.korban_luka, korbanMeninggal: r.korban_meninggal, nilaiAsetDiselamatkan: r.nilai_aset_diselamatkan === null ? null : Number(r.nilai_aset_diselamatkan),
    kolomTidakDiisi: kolomFromSql(r.kolom_tidak_diisi), catatanTidakLangsung: r.catatan_kerugian_tidak_langsung ?? "", status: r.status, catatanPengembalian: r.catatan_pengembalian,
    pendataanBerlanjut: r.pendataan_berlanjut, tindakLanjutTanggal: r.tindak_lanjut_tanggal, isDummy: r.is_dummy,
    dibuatOleh: r.dibuat_oleh ?? start.dibuatOleh,
    taksirCepat: r.meta?.taksirCepat ?? false, penilai: r.meta?.penilai ?? start.penilai, penilaiId: r.meta?.penilaiId ?? start.penilaiId,
    snapshot: r.meta?.snapshot ?? null, kelurahan: r.meta?.kelurahan ?? "", komponen,
    syncState: "tersinkron", remoteStamp: b.stamp, serverRevision: b.serverRevision,
    syncedAt: new Date().toISOString(), syncError: null,
  };
}

// ------------------------------------------------------------------ status path

const EDGES: Record<StatusLokal, StatusLokal[]> = {
  draft: ["diajukan"],
  diajukan: ["divalidasi", "dikembalikan"],
  dikembalikan: ["diajukan"],
  divalidasi: ["ditutup", "dikembalikan"],
  ditutup: [],
};

/**
 * The transitions needed to get from the server's status to the local one, in order (shortest path).
 * Empty when equal; null when the server is ahead or the move is not allowed (treated as a conflict).
 */
export function statusPath(from: StatusLokal, to: StatusLokal): StatusLokal[] | null {
  if (from === to) return [];
  const queue: StatusLokal[][] = [[from]];
  const seen = new Set<StatusLokal>([from]);
  while (queue.length > 0) {
    const path = queue.shift() as StatusLokal[];
    for (const next of EDGES[path[path.length - 1]]) {
      if (seen.has(next)) continue;
      const p = [...path, next];
      if (next === to) return p.slice(1);
      seen.add(next);
      queue.push(p);
    }
  }
  return null;
}
