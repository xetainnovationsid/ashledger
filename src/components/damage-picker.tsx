"use client";

import { Button, cn } from "@/components/ui";
import { NumberInput } from "@/components/wizard/number-input";
import { bpToPercent, bandOf, percentToBp, resolveTingkat, TINGKAT_ORDER, type ReferenceData } from "@/lib/calc/reference";
import type { TingkatKerusakan } from "@/lib/calc/types";
import { validatePersenManual } from "@/lib/schemas/komponen";

export const TINGKAT_LABEL: Record<TingkatKerusakan, string> = {
  tidak_ada: "Tidak ada kerusakan",
  terdampak: "Terdampak",
  ringan: "Ringan",
  berat: "Berat",
  hancur: "Hancur",
  // Levels of older reference versions
  sedang: "Sedang (versi lama)",
  hangus_total: "Hangus total (versi lama)",
};

/** Simple pictograms of a building at each damage level. Decorative; the text label carries the meaning. */
export function Pictogram({ tingkat }: { tingkat: TingkatKerusakan }) {
  const stroke = "currentColor";
  const t = tingkat === "sedang" ? "berat" : tingkat === "hangus_total" ? "hancur" : tingkat;
  return (
    <svg viewBox="0 0 64 48" className="h-14 w-20" aria-hidden="true" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round">
      <line x1="2" y1="44" x2="62" y2="44" />
      {(t === "tidak_ada" || t === "terdampak") && (
        <>
          <rect x="14" y="22" width="36" height="22" />
          <polygon points="10,22 32,6 54,22" />
          <rect x="28" y="32" width="8" height="12" />
          <rect x="18" y="27" width="6" height="6" />
        </>
      )}
      {t === "terdampak" && (
        <>
          <path d="M20 4 q-3 -3 0 -6" strokeDasharray="2 2" />
          <path d="M44 6 q3 -3 0 -6" strokeDasharray="2 2" />
          <circle cx="42" cy="30" r="2.5" fill={stroke} opacity=".25" stroke="none" />
        </>
      )}
      {t === "ringan" && (
        <>
          <rect x="14" y="22" width="36" height="22" />
          <polygon points="10,22 32,6 54,22" />
          <circle cx="24" cy="16" r="3" fill={stroke} opacity=".35" stroke="none" />
          <circle cx="40" cy="30" r="3" fill={stroke} opacity=".35" stroke="none" />
          <rect x="28" y="32" width="8" height="12" />
        </>
      )}
      {t === "berat" && (
        <>
          <rect x="14" y="22" width="36" height="22" />
          <polygon points="10,22 32,6 32,22" />
          <polyline points="32,6 42,14 38,18 54,22" strokeDasharray="3 3" />
          <rect x="18" y="28" width="9" height="9" fill={stroke} opacity=".35" />
          <rect x="30" y="32" width="8" height="12" />
        </>
      )}
      {t === "hancur" && (
        <>
          <polyline points="8,44 14,38 20,43 28,34 36,42 44,36 52,43 58,40" />
          <polyline points="16,44 16,30 22,34 26,26" />
          <rect x="22" y="40" width="8" height="4" fill={stroke} opacity=".35" />
          <rect x="38" y="41" width="10" height="3" fill={stroke} opacity=".35" />
        </>
      )}
    </svg>
  );
}

const pct = (bp: number) => `${bp / 100}%`.replace(".", ",");

/**
 * Damage as percentage bands. The band's range and default middle come from the reference data, never from this file.
 * The officer may type their own percentage inside the band; the result stays a range (band min to band max).
 */
export function DamagePicker({
  value, persenManualBp, onChange, onPersenChange, reference, compact = false, name,
}: {
  value: TingkatKerusakan | null;
  persenManualBp: number | null;
  /** Choosing another band clears the manual percentage (it may not fit the new band). */
  onChange: (t: TingkatKerusakan) => void;
  onPersenChange: (bp: number | null) => void;
  reference: ReferenceData;
  compact?: boolean;
  name: string;
}) {
  const current = value ? resolveTingkat(reference, value) : null;
  const band = current ? reference.kerusakan.find((x) => x.tingkat === current) : undefined;
  const fixed = band !== undefined && band.min === band.max; // "no damage" is exactly 0%
  const error = current && !fixed ? validatePersenManual(bandOf(reference, current), persenManualBp) : null;
  const inputId = `${name}-persen`;

  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="sr-only">Tingkat kerusakan</legend>
        <div className={cn("grid gap-2", compact ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-1 sm:grid-cols-2")}>
          {TINGKAT_ORDER.map((t) => {
            const k = reference.kerusakan.find((x) => x.tingkat === t);
            if (!k) return null;
            const selected = current === t;
            return (
              <label
                key={t}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-surface p-3 transition-colors duration-150",
                  selected
                    ? "border-primary bg-primary/12"
                    : "border-border hover:border-foreground/35 hover:bg-surface-elevated",
                )}
              >
                <input
                  type="radio" name={name} value={t} checked={selected}
                  onChange={() => onChange(t)} className="size-5 shrink-0 accent-[var(--primary)]"
                />
                {compact ? null : <span className="text-muted"><Pictogram tingkat={t} /></span>}
                <span className="min-w-0">
                  <span className="block font-medium">{TINGKAT_LABEL[t]}</span>
                  <span className="block text-sm text-muted">{k.min === k.max ? pct(k.min) : `${pct(k.min)} – ${pct(k.max)}`}</span>
                  {!compact ? <span className="mt-0.5 block text-sm text-muted">{k.deskripsi}</span> : null}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {band && !fixed ? (
        <div className="rounded-lg border border-border bg-background p-3">
          <label htmlFor={inputId} className="block text-base font-medium">Persentase kerusakan (opsional)</label>
          <p className="text-sm text-muted">
            Dipakai {pct(band.tengah)} (nilai tengah pita) bila dikosongkan. Isi bila Anda dapat memperkirakan lebih tepat,
            antara {pct(band.min)} dan {pct(band.max)}.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="w-40">
              <NumberInput
                id={inputId} value={persenManualBp === null ? null : bpToPercent(persenManualBp)} suffix="%"
                placeholder={String(bpToPercent(band.tengah)).replace(".", ",")}
                onChange={(v) => onPersenChange(v === null ? null : percentToBp(v))}
              />
            </div>
            {persenManualBp !== null ? (
              <Button variant="ghost" className="min-h-10 px-3" onClick={() => onPersenChange(null)}>Pakai nilai tengah</Button>
            ) : null}
          </div>
          {error ? <p role="alert" className="mt-2 text-sm text-notice-fg">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
