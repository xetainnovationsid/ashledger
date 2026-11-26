"use client";

import { TINGKAT_ORDER, type ReferenceData } from "@/lib/calc/reference";
import type { TingkatKerusakan } from "@/lib/calc/types";
import { cn } from "@/components/ui";

export const TINGKAT_LABEL: Record<TingkatKerusakan, string> = {
  ringan: "Ringan",
  sedang: "Sedang",
  berat: "Berat",
  hangus_total: "Hangus total",
};

/** Simple pictograms of a building at each damage level. Decorative; the text label carries the meaning. */
export function Pictogram({ tingkat }: { tingkat: TingkatKerusakan }) {
  const stroke = "currentColor";
  return (
    <svg viewBox="0 0 64 48" className="h-14 w-20" aria-hidden="true" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round">
      <line x1="2" y1="44" x2="62" y2="44" />
      {tingkat === "ringan" && (
        <>
          <rect x="14" y="22" width="36" height="22" />
          <polygon points="10,22 32,6 54,22" />
          <circle cx="24" cy="16" r="3" fill={stroke} opacity=".35" stroke="none" />
          <circle cx="40" cy="30" r="3" fill={stroke} opacity=".35" stroke="none" />
          <rect x="28" y="32" width="8" height="12" />
        </>
      )}
      {tingkat === "sedang" && (
        <>
          <rect x="14" y="22" width="36" height="22" />
          <polygon points="10,22 32,6 32,22" />
          <polyline points="32,6 42,14 38,18 54,22" strokeDasharray="3 3" />
          <rect x="18" y="28" width="9" height="9" fill={stroke} opacity=".35" />
          <rect x="30" y="32" width="8" height="12" />
        </>
      )}
      {tingkat === "berat" && (
        <>
          <polyline points="14,44 14,24 22,30 26,20 32,28 36,22 42,32 50,26 50,44" />
          <rect x="22" y="34" width="10" height="10" fill={stroke} opacity=".35" />
          <line x1="14" y1="24" x2="10" y2="20" />
        </>
      )}
      {tingkat === "hangus_total" && (
        <>
          <polyline points="8,44 14,38 20,43 28,34 36,42 44,36 52,43 58,40" />
          <rect x="22" y="40" width="8" height="4" fill={stroke} opacity=".35" />
          <rect x="38" y="41" width="10" height="3" fill={stroke} opacity=".35" />
        </>
      )}
    </svg>
  );
}

const pct = (bp: number) => `${bp / 100}%`.replace(".", ",");

/** Illustrated checklist for the damage level. The % range comes from the reference table, never hardcoded here. */
export function DamagePicker({
  value, onChange, reference, compact = false, name,
}: {
  value: TingkatKerusakan | null;
  onChange: (t: TingkatKerusakan) => void;
  reference: ReferenceData;
  compact?: boolean;
  name: string;
}) {
  return (
    <fieldset>
      <legend className="sr-only">Tingkat kerusakan</legend>
      <div className={cn("grid gap-2", compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1 sm:grid-cols-2")}>
        {TINGKAT_ORDER.map((t) => {
          const k = reference.kerusakan.find((x) => x.tingkat === t);
          const selected = value === t;
          return (
            <label
              key={t}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-surface p-3",
                selected ? "border-primary ring-2 ring-primary" : "border-border hover:bg-background",
              )}
            >
              <input
                type="radio" name={name} value={t} checked={selected}
                onChange={() => onChange(t)} className="size-5 shrink-0 accent-[var(--primary)]"
              />
              {compact ? null : <span className="text-muted"><Pictogram tingkat={t} /></span>}
              <span className="min-w-0">
                <span className="block font-medium">{TINGKAT_LABEL[t]}</span>
                {k ? <span className="block text-sm text-muted">{pct(k.min)} – {pct(k.max)}</span> : null}
                {k && !compact ? <span className="mt-0.5 block text-sm text-muted">{k.deskripsi}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
