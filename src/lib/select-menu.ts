/** Pure helpers for the pop-up menu (SelectMenu): filtering, keyboard movement and type-ahead. No UI or DOM here. */

export interface MenuOption {
  value: string;
  label: string;
  /** Secondary text shown under the label (e.g. a short explanation). */
  detail?: string;
}

/** Lowercase, strip diacritics and collapse spaces so "  Dukuh  PAKIS " matches "dukuh pakis". */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Options whose label contains the query. Labels that start with the query come first, then those where a word starts
 * with it, then the rest; the original order is kept inside each group. An empty query returns everything.
 */
export function filterOptions(options: readonly MenuOption[], query: string): MenuOption[] {
  const q = normalize(query);
  if (!q) return [...options];
  const rank = (o: MenuOption): number => {
    const l = normalize(o.label);
    if (l.startsWith(q)) return 0;
    if (l.split(" ").some((w) => w.startsWith(q))) return 1;
    return l.includes(q) ? 2 : 3;
  };
  return options
    .map((o, i) => ({ o, i, r: rank(o) }))
    .filter((x) => x.r < 3)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.o);
}

/** Next highlighted index for an arrow/Home/End key. Wraps around like a native menu; -1 means nothing highlighted. */
export function moveIndex(current: number, count: number, key: "ArrowDown" | "ArrowUp" | "Home" | "End"): number {
  if (count <= 0) return -1;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowDown") return current < 0 || current >= count - 1 ? 0 : current + 1;
  return current <= 0 ? count - 1 : current - 1;
}

/** Type-ahead for menus without a search box: the first option after `from` whose label starts with `typed`. */
export function typeAheadIndex(options: readonly MenuOption[], typed: string, from: number): number {
  const q = normalize(typed);
  if (!q) return -1;
  const n = options.length;
  for (let step = 1; step <= n; step++) {
    const i = (from + step) % n;
    if (normalize(options[i].label).startsWith(q)) return i;
  }
  return -1;
}
