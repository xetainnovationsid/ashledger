const PATTERNS = {
  int: /^\d*$/,
  intNeg: /^-?\d*$/,
  dec: /^\d*[.,]?\d*$/,
  decNeg: /^-?\d*[.,]?\d*$/,
};

/** Whether `raw` is an acceptable partial entry for a numeric text field (e.g. "-7.", "12,5"). */
export function isAllowedNumberText(raw: string, opts: { integer?: boolean; allowNegative?: boolean } = {}): boolean {
  const key = opts.integer ? (opts.allowNegative ? "intNeg" : "int") : opts.allowNegative ? "decNeg" : "dec";
  return PATTERNS[key].test(raw);
}

/** Parses accepted text to a number; blank or a lone "-" / "." gives null. */
export function parseNumberText(raw: string): number | null {
  if (raw === "") return null;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
