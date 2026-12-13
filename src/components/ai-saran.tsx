"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, selectClass } from "@/components/ui";
import { fetchAiState, submitReview, type AiState } from "@/lib/ai/client";
import { describeForOfficer, ELEMENTS, ELEMENT_LABEL, type PhotoDescription } from "@/lib/ai/description";
import { applyEdits, effectiveDescription, jobNotice, KEPUTUSAN_LABEL, type JobStatus, type Keputusan, type SaranRow } from "@/lib/ai/review";

const RATING_OPTIONS = [
  { value: 0, label: "Tidak tampak kerusakan" },
  { value: 1, label: "Rusak sebagian" },
  { value: 2, label: "Rusak berat atau hancur" },
] as const;

const POLL_MS = 30_000;
const POLL_MAX = 20;

/**
 * Loads AI descriptions for photos that have been uploaded. Polls gently while jobs are still pending, and
 * stops after a while. Errors are swallowed on purpose: the description is optional and must never get in the way.
 */
export function useAiState(fotoIds: string[], enabled: boolean) {
  const key = fotoIds.join(",");
  const [state, setState] = useState<AiState>({ saran: {}, job: {} });

  const load = useCallback(async () => {
    if (!enabled || !key) return null;
    try {
      const next = await fetchAiState(key.split(","));
      setState(next);
      return next;
    } catch {
      return null;
    }
  }, [enabled, key]);

  useEffect(() => {
    if (!enabled || !key) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let rounds = 0;
    const tick = async () => {
      const next = await load();
      if (cancelled) return;
      const pending = next ? Object.values(next.job).some((s) => s === "menunggu" || s === "berjalan") : false;
      if (pending && ++rounds < POLL_MAX) timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, key, load]);

  return { state, reload: load };
}

/** Presentational: shows one description and, when allowed, the three ways to answer it. */
export function AiSaranCard({
  row, job, editable, busy, error, onReview,
}: {
  row: SaranRow | undefined;
  job: JobStatus | undefined;
  editable: boolean;
  busy: boolean;
  error: string | null;
  onReview: (keputusan: Keputusan, edited: PhotoDescription | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PhotoDescription | null>(null);

  if (!row) {
    const text = jobNotice(job);
    return text ? <p className="text-sm text-muted">{text}</p> : null;
  }

  const description = effectiveDescription(row);
  if (!description) return null;
  const reading = describeForOfficer(description);

  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface p-3 text-sm" aria-label="Deskripsi otomatis foto">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">Deskripsi otomatis</p>
        <Badge tone={row.keputusan === "belum_ditinjau" ? "notice" : "success"}>{KEPUTUSAN_LABEL[row.keputusan]}</Badge>
      </div>

      {reading.kind === "tidak_dinilai" ? (
        <p>{reading.message}</p>
      ) : (
        <>
          <ul className="space-y-0.5">
            {reading.lines.map((l) => <li key={l}>{l}</li>)}
          </ul>
          {reading.findings.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-5 text-muted">
              {reading.findings.map((f) => <li key={f}>{f}</li>)}
            </ul>
          ) : null}
          {reading.caution ? <p className="text-muted">{reading.caution}</p> : null}
        </>
      )}

      <p className="text-muted">
        Ini deskripsi dari AI, bukan penilaian. Tingkat kerusakan dan nilai kerugian tetap ditentukan petugas.
      </p>

      {editable && reading.kind === "terbaca" && !editing ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-10 px-3" disabled={busy} onClick={() => onReview("diterima", null)}>Sesuai</Button>
          <Button variant="secondary" className="min-h-10 px-3" disabled={busy} onClick={() => { setDraft(description); setEditing(true); }}>Ubah</Button>
          <Button variant="secondary" className="min-h-10 px-3" disabled={busy} onClick={() => onReview("ditolak", null)}>Tidak sesuai</Button>
        </div>
      ) : null}

      {editing && draft ? (
        <div className="space-y-2">
          {ELEMENTS.map((e) => (
            <label key={e} className="block">
              <span className="mb-1 block font-medium">{ELEMENT_LABEL[e]}</span>
              <select
                className={selectClass}
                value={draft[e]}
                onChange={(ev) => setDraft(applyEdits(draft, { ratings: { [e]: Number(ev.target.value) as 0 | 1 | 2 } }))}
              >
                {RATING_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
          <label className="flex min-h-10 items-center gap-2">
            <input type="checkbox" checked={draft.jelaga === 1} onChange={(ev) => setDraft(applyEdits(draft, { ratings: {}, jelaga: ev.target.checked }))} />
            <span>Terlihat jelaga atau perubahan warna akibat panas</span>
          </label>
          <div className="flex gap-2">
            <Button className="min-h-10 px-3" disabled={busy} onClick={() => { onReview("diubah", draft); setEditing(false); }}>Simpan perubahan</Button>
            <Button variant="ghost" className="min-h-10 px-3" onClick={() => setEditing(false)}>Batal</Button>
          </div>
        </div>
      ) : null}

      {error ? <p role="alert" className="text-notice-fg">{error}</p> : null}
    </div>
  );
}

/** Container for one photo: owns the saving state and refreshes after a review. */
export function AiSaranForFoto({
  fotoId, state, editable, reload,
}: { fotoId: string; state: AiState; editable: boolean; reload: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const row = state.saran[fotoId];

  async function onReview(keputusan: Keputusan, edited: PhotoDescription | null) {
    if (!row) return;
    setBusy(true);
    setError(null);
    try {
      await submitReview(row.id, keputusan, edited);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tinjauan belum dapat disimpan.");
    } finally {
      setBusy(false);
    }
  }

  return <AiSaranCard row={row} job={state.job[fotoId]} editable={editable} busy={busy} error={error} onReview={onReview} />;
}
