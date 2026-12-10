import type { SupabaseClient } from "@supabase/supabase-js";
import type { Json } from "../audit";
import type { AuditLocal } from "./local";

/** An audit entry as shown in the UI. `aksi` is free text because the server also logs actions like UBAH_PERAN. */
export type AuditView = Omit<AuditLocal, "aksi"> & { aksi: string };

interface AuditRow {
  id: number | string;
  tabel: string;
  record_id: string | null;
  aksi: string;
  user_id: string | null;
  waktu: string;
  nilai_lama: Record<string, Json> | null;
  nilai_baru: Record<string, Json> | null;
  ref_versi_id: string | null;
}

/**
 * The system-wide audit log from the server: every user's changes, newest first.
 * Row-level security decides who may read it; callers should treat an error as "not available" and fall back.
 */
export async function fetchServerAudit(sb: SupabaseClient, limit: number): Promise<AuditView[]> {
  const { data, error } = await sb
    .from("audit_log")
    .select("id, tabel, record_id, aksi, user_id, waktu, nilai_lama, nilai_baru, ref_versi_id")
    .order("waktu", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as AuditRow[];

  const userIds = [...new Set(rows.map((r) => r.user_id).filter((v): v is string => !!v))];
  const names = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await sb.from("profiles").select("id, nama").in("id", userIds);
    for (const p of (profiles ?? []) as { id: string; nama: string }[]) names.set(p.id, p.nama);
  }

  return rows.map((r) => ({
    id: String(r.id),
    tabel: r.tabel,
    recordId: r.record_id ?? "",
    aksi: r.aksi,
    userId: r.user_id,
    userNama: r.user_id ? (names.get(r.user_id) ?? "") : "Sistem",
    waktu: r.waktu,
    nilaiLama: r.nilai_lama,
    nilaiBaru: r.nilai_baru,
    refVersiId: r.ref_versi_id,
  }));
}
