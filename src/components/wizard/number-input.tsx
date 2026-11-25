"use client";

import { useState } from "react";
import { inputClass } from "@/components/ui";
import { isAllowedNumberText, parseNumberText } from "@/lib/number-text";

/**
 * Numeric text input that keeps what the user typed while editing and reports a number (or null when blank).
 * `integer` rejects decimals, used for rupiah and counts.
 */
export function NumberInput({
  id, value, onChange, integer = false, allowNegative = false, placeholder, suffix, ariaLabel,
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
}) {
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
          setText(raw);
          const next = parseNumberText(raw);
          setLastValue(next);
          onChange(next);
        }}
      />
      {suffix ? <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">{suffix}</span> : null}
    </div>
  );
}
