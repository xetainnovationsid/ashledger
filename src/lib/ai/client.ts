"use client";

import { supabaseBrowser } from "@/lib/supabase/client";
import type { PhotoDescription } from "./description";
import type { JobStatus, Keputusan, SaranRow } from "./review";

/**
 * Browser side of the AI description feature. Reads suggestions through RLS with the signed-in user's own
 * session and sends the officer's review back. Nothing here can create or alter AI output; the database
 * only allows the two review columns to be updated, and only by the officer who owns an editable record.
 */

export interface AiState {
  saran: Record<string, SaranRow>;
  job: Record<string, JobStatus>;
}

export async function fetchAiState(fotoIds: string[]): Promise<AiState> {
  const state: AiState = { saran: {}, job: {} };
  if (fotoIds.length === 0) return state;
  const sb = supabaseBrowser();
  const [saran, jobs] = await Promise.all([
    sb.from("ai_saran").select("id, foto_id, hasil, keputusan, hasil_petugas").in("foto_id", fotoIds),
    sb.from("ai_job").select("foto_id, status").in("foto_id", fotoIds),
  ]);
  // A read error is not shown to the officer: the suggestion is optional, so it simply does not appear.
  for (const r of (saran.data ?? []) as SaranRow[]) state.saran[r.foto_id] = r;
  for (const j of (jobs.data ?? []) as { foto_id: string; status: JobStatus }[]) state.job[j.foto_id] = j.status;
  return state;
}

export async function submitReview(saranId: string, keputusan: Keputusan, hasilPetugas: PhotoDescription | null): Promise<void> {
  const { data, error } = await supabaseBrowser()
    .from("ai_saran")
    .update({ keputusan, hasil_petugas: keputusan === "diubah" ? hasilPetugas : null })
    .eq("id", saranId)
    .select("id");
  if (error) throw new Error("Tinjauan belum dapat disimpan. Coba lagi saat tersambung.");
  // RLS answers "not allowed" with zero rows, not an error (for example once the record has been submitted).
  if (!data || data.length === 0) throw new Error("Tinjauan tidak dapat diubah lagi karena catatan sudah diajukan.");
}
