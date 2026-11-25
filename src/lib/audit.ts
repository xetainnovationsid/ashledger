/** Pure helpers for the audit trail: who changed what, old vs new values. */

export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
export type Fields = Record<string, unknown>;

export interface FieldDiff {
  lama: Record<string, Json>;
  baru: Record<string, Json>;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const norm = (v: unknown): Json => (v === undefined ? null : (v as Json));

/** Changed top-level fields between two objects, ignoring volatile ones. Null when nothing changed. */
export function diffFields(oldV: Fields | null, newV: Fields | null, ignore: string[] = []): FieldDiff | null {
  const lama: Record<string, Json> = {};
  const baru: Record<string, Json> = {};
  const keys = new Set([...Object.keys(oldV ?? {}), ...Object.keys(newV ?? {})]);
  for (const k of keys) {
    if (ignore.includes(k)) continue;
    if (!same(oldV?.[k], newV?.[k])) {
      lama[k] = norm(oldV?.[k]);
      baru[k] = norm(newV?.[k]);
    }
  }
  return Object.keys(baru).length === 0 ? null : { lama, baru };
}

type WithId = { id: string } & Fields;

/**
 * Diff of an incident including its components, flattened so a single changed field in one component reads as
 * `komponen[<id>].luasM2` instead of replacing the whole array.
 */
export function diffKejadian(oldK: (Fields & { komponen?: WithId[] }) | null, newK: Fields & { komponen?: WithId[] }, ignore: string[] = []): FieldDiff | null {
  const { komponen: oc = [], ...oRest } = oldK ?? {};
  const { komponen: nc = [], ...nRest } = newK;
  const base = diffFields(oldK ? oRest : null, nRest, ignore);
  const lama: Record<string, Json> = { ...(base?.lama ?? {}) };
  const baru: Record<string, Json> = { ...(base?.baru ?? {}) };
  const ids = new Set([...oc.map((c) => c.id), ...nc.map((c) => c.id)]);
  for (const id of ids) {
    const o = oc.find((c) => c.id === id) ?? null;
    const n = nc.find((c) => c.id === id) ?? null;
    const d = diffFields(o, n);
    if (!d) continue;
    if (!o || !n) {
      lama[`komponen[${id}]`] = norm(o);
      baru[`komponen[${id}]`] = norm(n);
      continue;
    }
    for (const k of Object.keys(d.baru)) {
      lama[`komponen[${id}].${k}`] = d.lama[k];
      baru[`komponen[${id}].${k}`] = d.baru[k];
    }
  }
  return Object.keys(baru).length === 0 ? null : { lama, baru };
}

/**
 * Merges a new diff into a recent one (same actor, same record) so continuous autosaves read as one edit.
 * The earliest old value is kept; the latest new value wins; fields that returned to the original are dropped.
 */
export function mergeDiff(prev: FieldDiff, next: FieldDiff): FieldDiff | null {
  const lama = { ...prev.lama };
  const baru = { ...prev.baru };
  for (const k of Object.keys(next.baru)) {
    if (!(k in lama)) lama[k] = next.lama[k];
    baru[k] = next.baru[k];
    if (same(lama[k], baru[k])) {
      delete lama[k];
      delete baru[k];
    }
  }
  return Object.keys(baru).length === 0 ? null : { lama, baru };
}
