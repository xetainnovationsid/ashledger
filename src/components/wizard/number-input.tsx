"use client";

import { useState } from "react";
import { inputClass } from "@/components/ui";
import { isAllowedNumberText, parseNumberText } from "@/lib/number-text";

/**
 * Numeric text input that keeps what the user typed while editing and reports a number (or null when blank).
 * `integer` rejects decimals, used for rupiah and counts.
 */
export function NumberInput({
  id, value, onChange, integer = false, allowNegative = false, placeholder, suffix, ariaLabel, max, maxLabel,
}: {
  id?: string;
  value: number | null;
  onChange: (v: number | null) => void;
  integer?: boolean;
  /** Allows a leading minus sign (coordinates). */
  allowNegative?: boolean;
  placeholder?: string;
  suffix?: string;
  ariaLabel?: string;
  /** Largest accepted value; typing past it is refused and a short note says why. */
  max?: number;
  /** How the limit is written in that note, e.g. "Rp 100 miliar". */
  maxLabel?: string;
}) {
  const [capped, setCapped] = useState(false);
  const [text, setText] = useState(value === null ? "" : String(value));
  const [lastValue, setLastValue] = useState(value);
  // Re-sync when the value is changed from outside (e.g. reset), but not while typing a partial number like "12,".
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== Number(text.replace(",", "."))) setText(value === null ? "" : String(value));
  }

  return (
    <div className="relative">
      <input
        id={id}
        aria-label={ariaLabel}
        className={inputClass + (suffix ? " pr-14" : "")}
        inputMode={allowNegative ? "text" : integer ? "numeric" : "decimal"}
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          const raw = e.target.value;
          if (!isAllowedNumberText(raw, { integer, allowNegative })) return;
          const next = parseNumberText(raw);
          if (max !== undefined && next !== null && next > max) return setCapped(true);
          setCapped(false);
          setText(raw);
          setLastValue(next);
          onChange(next);
        }}
      />
      {suffix ? <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">{suffix}</span> : null}
      {capped ? <p role="status" className="mt-1.5 text-sm text-notice-fg">Nilai melebihi batas isian{maxLabel ? ` (${maxLabel})` : ""}. Periksa kembali jumlah angka nol.</p> : null}
    </div>
  );
}
