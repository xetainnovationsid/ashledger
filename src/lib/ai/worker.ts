import type { DescribeResult } from "./provider";

/**
 * Processes queued AI photo-description jobs. Orchestration only: every side effect (storage, DB, network,
 * image handling, the clock) is injected, so the retry and failure rules can be unit tested without any of them.
 *
 * Rules:
 * - One job failing never stops the batch, and nothing here can block recording or validation.
 * - A refusal or an unreadable photo will not change on retry, so the job is skipped ("dilewati").
 * - Network or format failures and photos not uploaded yet are retried with a growing delay, up to MAX_ATTEMPTS.
 * - If AI is not configured, jobs are skipped with a reason instead of piling up.
 */

export const MAX_ATTEMPTS = 3;

export interface AiJobRow {
  id: string;
  foto_id: string;
  kejadian_id: string;
  /** Already incremented by the claim, so the first attempt has percobaan = 1. */
  percobaan: number;
}

export type JobUpdate =
  | { status: "selesai" }
  | { status: "dilewati"; alasan: string }
  | { status: "gagal"; alasan: string }
  | { status: "menunggu"; alasan: string; dijadwalkanPada: Date };

export interface WorkerDeps {
  claim(limit: number): Promise<AiJobRow[]>;
  /** Raw photo bytes, or null while the file is not in storage yet. */
  loadPhoto(job: AiJobRow): Promise<Uint8Array | null>;
  /** Orientation-corrected, shrunk JPEG without metadata, base64 encoded. Throws on an unreadable image. */
  prepare(bytes: Uint8Array): Promise<string>;
  describe(jpegBase64: string): Promise<DescribeResult>;
  saveSuggestion(job: AiJobRow, result: Extract<DescribeResult, { ok: true }>): Promise<void>;
  finish(job: AiJobRow, update: JobUpdate): Promise<void>;
  now(): Date;
}

export interface BatchSummary {
  diambil: number;
  selesai: number;
  dilewati: number;
  diulang: number;
  gagal: number;
}

/** 2, 4, 8 minutes after attempt 1, 2, 3. */
export function backoffMinutes(percobaan: number): number {
  return 2 ** Math.max(1, percobaan);
}

function retryOrFail(job: AiJobRow, alasan: string, now: Date): JobUpdate {
  if (job.percobaan >= MAX_ATTEMPTS) return { status: "gagal", alasan: `${alasan} (melebihi batas percobaan)` };
  return { status: "menunggu", alasan, dijadwalkanPada: new Date(now.getTime() + backoffMinutes(job.percobaan) * 60_000) };
}

async function decide(job: AiJobRow, deps: WorkerDeps): Promise<JobUpdate> {
  const bytes = await deps.loadPhoto(job);
  if (!bytes) return retryOrFail(job, "foto belum tersedia di penyimpanan", deps.now());

  let base64: string;
  try {
    base64 = await deps.prepare(bytes);
  } catch {
    return { status: "dilewati", alasan: "foto tidak dapat dibaca" };
  }

  const result = await deps.describe(base64);
  if (result.ok) {
    await deps.saveSuggestion(job, result);
    return { status: "selesai" };
  }
  switch (result.reason) {
    case "tidak_dikonfigurasi":
      return { status: "dilewati", alasan: "AI belum dikonfigurasi" };
    case "ditolak":
      return { status: "dilewati", alasan: "foto ditolak penyedia AI" };
    case "tidak_terbaca":
      return retryOrFail(job, "balasan AI tidak dapat dibaca", deps.now());
    default:
      return retryOrFail(job, "penyedia AI tidak dapat dihubungi", deps.now());
  }
}

export async function processBatch(deps: WorkerDeps, limit = 5): Promise<BatchSummary> {
  const jobs = await deps.claim(limit);
  const summary: BatchSummary = { diambil: jobs.length, selesai: 0, dilewati: 0, diulang: 0, gagal: 0 };
  for (const job of jobs) {
    let update: JobUpdate;
    try {
      update = await decide(job, deps);
    } catch {
      update = retryOrFail(job, "kesalahan tak terduga saat memproses", deps.now());
    }
    try {
      await deps.finish(job, update);
    } catch {
      // The claim function retakes a job left in 'berjalan' after 10 minutes, so a failed write is recoverable.
      continue;
    }
    if (update.status === "selesai") summary.selesai++;
    else if (update.status === "dilewati") summary.dilewati++;
    else if (update.status === "menunggu") summary.diulang++;
    else summary.gagal++;
  }
  return summary;
}
