/**
 * RemoteStore over Supabase (Postgres + Storage). RLS and the triggers in supabase/migrations decide what is allowed.
 *
 * NOTE: not exercised against a live project yet (none exists). The engine it plugs into is covered by tests with a
 * fake server that mirrors the same rules; verify this adapter first when a Supabase project is available.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { DraftConflictError, type FotoUpload, type KomentarRow, type RemoteStore } from "./engine";
import { pullFloor } from "./cursor";
import type { KejadianRow, KomponenRow, RemoteBundle } from "./mappers";

const must = <T>(res: { data: T; error: { message: string; code?: string } | null }): T => {
  if (res.error?.code === "40001" || res.error?.message.includes("draft_revision_conflict")) throw new DraftConflictError();
  if (res.error) throw new Error(res.error.message);
  return res.data;
};

const KEJADIAN_FIELDS: (keyof KejadianRow)[] = [
  "tanggal", "jam", "lat", "lng", "alamat", "kecamatan", "jenis_objek", "penyebab", "luas_terdampak_m2", "korban_luka",
  "korban_meninggal", "nilai_aset_diselamatkan", "catatan_kerugian_tidak_langsung", "kolom_tidak_diisi", "catatan_pengembalian", "pendataan_berlanjut",
  "tindak_lanjut_tanggal", "is_dummy", "meta",
];

const pick = <T extends object>(o: T, keys: (keyof T)[]) => Object.fromEntries(keys.map((k) => [k, o[k]]));

/** Columns an officer may write on a component. Final value, validator and date are set only by a reviewer. */
const KOMPONEN_OFFICER_FIELDS: (keyof KomponenRow)[] = [
  "id", "kejadian_id", "kategori", "deskripsi", "keputusan", "alasan_tidak_ditaksir", "basis_penilaian", "nilai_awal",
  "nilai_min", "nilai_max", "nilai_sebelum_kejadian", "nilai_sebelum_manual", "penilai", "sumber_pembanding", "nilai_pembanding", "status_verifikasi", "taksir_cepat", "rincian",
];

type DbRow = Record<string, unknown> & { updated_at?: string };

function toBundle(row: DbRow, komponen: DbRow[]): RemoteBundle {
  const stamps = [row.updated_at, ...komponen.map((c) => c.updated_at)].filter(Boolean) as string[];
  return {
    row: row as unknown as KejadianRow,
    komponen: komponen as unknown as KomponenRow[],
    stamp: stamps.sort().at(-1) ?? "",
    serverRevision: Number(row.sync_revision ?? 0),
  };
}

export function supabaseRemote(sb: SupabaseClient): RemoteStore {
  const loadBundles = async (ids: string[]): Promise<RemoteBundle[]> => {
    if (ids.length === 0) return [];
    const rows = must(await sb.from("kejadian").select("*").in("id", ids)) as DbRow[];
    const comps = must(await sb.from("komponen_kerugian").select("*").in("kejadian_id", ids)) as DbRow[];
    return rows.map((r) => toBundle(r, comps.filter((c) => c.kejadian_id === r.id)));
  };

  return {
    async fetch(id) {
      return (await loadBundles([id]))[0] ?? null;
    },

    async syncDraft(b, expectedRevision, requestId) {
      const revision = must(await sb.rpc("sync_draft", {
        p_kejadian: { id: b.row.id, status: "draft", dibuat_oleh: b.row.dibuat_oleh, ...pick(b.row, KEJADIAN_FIELDS) },
        p_komponen: b.komponen.map((c) => pick(c, KOMPONEN_OFFICER_FIELDS)),
        p_expected_revision: expectedRevision,
        p_request_id: requestId,
      })) as number;
      const current = (await loadBundles([b.row.id]))[0];
      if (!current || current.serverRevision !== Number(revision)) throw new DraftConflictError();
      return { serverRevision: Number(revision), stamp: current.stamp };
    },

    async createDraft(b) {
      must(await sb.from("kejadian").insert({ id: b.row.id, dibuat_oleh: b.row.dibuat_oleh, status: "draft", ...pick(b.row, KEJADIAN_FIELDS) }));
      if (b.komponen.length > 0) {
        must(await sb.from("komponen_kerugian").insert(b.komponen.map((c) => pick(c, KOMPONEN_OFFICER_FIELDS))));
      }
    },

    async updateFields(b) {
      must(await sb.from("kejadian").update(pick(b.row, KEJADIAN_FIELDS)).eq("id", b.row.id));
      if (b.komponen.length > 0) {
        must(await sb.from("komponen_kerugian").upsert(b.komponen.map((c) => pick(c, KOMPONEN_OFFICER_FIELDS)), { onConflict: "id" }));
      }
      // Components removed on the device are removed on the server too (while the incident is still editable).
      const keep = b.komponen.map((c) => c.id);
      const existing = must(await sb.from("komponen_kerugian").select("id").eq("kejadian_id", b.row.id)) as { id: string }[];
      const gone = existing.map((e) => e.id).filter((id) => !keep.includes(id));
      if (gone.length > 0) must(await sb.from("komponen_kerugian").delete().in("id", gone));
    },

    async transition(id, to, extra) {
      must(await sb.from("kejadian").update({ status: to, catatan_pengembalian: extra.catatan_pengembalian }).eq("id", id));
    },

    async finalize(komponenId, v) {
      must(await sb.from("komponen_kerugian").update({ nilai_final: v.nilai_final, alasan_revisi: v.alasan_revisi }).eq("id", komponenId));
    },

    async uploadFoto(f: FotoUpload) {
      const { data: auth, error: authError } = await sb.auth.getUser();
      if (authError) throw new Error(authError.message);
      const uid = auth.user?.id ?? null;
      const path = `${f.kejadianId}/${f.id}.jpg`;
      // No upsert: the bucket has no UPDATE policy, so overwriting an existing object is always refused. The path is
      // derived from the photo id, so an object that already exists is this same photo from an earlier attempt.
      const up = await sb.storage.from("bukti").upload(path, f.blob, { contentType: "image/jpeg", upsert: false });
      if (up.error) {
        const status = String((up.error as { statusCode?: string | number }).statusCode ?? "");
        const exists = status === "409" || /already exists|duplicate/i.test(up.error.message);
        if (!exists) throw new Error(up.error.message);
      }
      must(await sb.from("foto_bukti").upsert(
        { id: f.id, kejadian_id: f.kejadianId, komponen_id: f.komponenId, storage_path: path, keterangan: f.keterangan, diunggah_oleh: uid },
        { onConflict: "id" },
      ));
    },

    async addKomentar(rows: KomentarRow[]) {
      must(await sb.from("komentar_validasi").upsert(rows, { onConflict: "id", ignoreDuplicates: true }));
    },

    async komponenIds() {
      // Ids only. Whatever the server returns beyond its row limit is simply not listed, which at worst causes a re-read.
      const rows = must(await sb.from("komponen_kerugian").select("id, kejadian_id").limit(5000)) as { id: string; kejadian_id: string }[];
      const out = new Map<string, string[]>();
      for (const r of rows) out.set(r.kejadian_id, [...(out.get(r.kejadian_id) ?? []), r.id]);
      return out;
    },

    async changedSince(cursor) {
      let kq = sb.from("kejadian").select("id, updated_at");
      let cq = sb.from("komponen_kerugian").select("kejadian_id, updated_at");
      // Re-read a short overlap window: rows can commit after the cursor already passed their timestamp.
      const floor = pullFloor(cursor);
      if (floor) { kq = kq.gte("updated_at", floor); cq = cq.gte("updated_at", floor); }
      const ks = must(await kq) as { id: string; updated_at: string }[];
      const cs = must(await cq) as { kejadian_id: string; updated_at: string }[];
      const ids = [...new Set([...ks.map((k) => k.id), ...cs.map((c) => c.kejadian_id)])];
      const latest = [...ks.map((k) => k.updated_at), ...cs.map((c) => c.updated_at)].sort().at(-1) ?? cursor;
      return { items: await loadBundles(ids), cursor: latest };
    },
  };
}
