/** Pure date helpers for the date/time pickers. Dates are ISO "YYYY-MM-DD" strings; no time zone maths involved. */

export const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
] as const;

/** Monday-first week, as used in Indonesia. */
export const WEEKDAYS_ID = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;

export interface YMD {
  y: number;
  m: number; // 1-12
  d: number;
}

const pad = (n: number, len = 2) => String(n).padStart(len, "0");

export function toIso({ y, m, d }: YMD): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function parseIso(s: string | null | undefined): YMD | null {
  if (!s) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export interface DayCell {
  iso: string;
  day: number;
  inMonth: boolean;
}

/** Always 42 cells (6 weeks, Monday first) so the calendar keeps a stable height. */
export function monthGrid(y: number, m: number): DayCell[] {
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(Date.UTC(y, m - 1, 1 - firstWeekday + i));
    const cell: YMD = { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
    cells.push({ iso: toIso(cell), day: cell.d, inMonth: cell.m === m && cell.y === y });
  }
  return cells;
}

export function shiftMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const idx = y * 12 + (m - 1) + delta;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
}

/** "10 Desember 2026", or "" for an empty/invalid value. */
export function formatIsoId(iso: string | null | undefined): string {
  const p = parseIso(iso);
  return p ? `${p.d} ${MONTHS_ID[p.m - 1]} ${p.y}` : "";
}

export function parseTime(s: string | null | undefined): { h: number; min: number } | null {
  if (!s) return null;
  const match = /^(\d{2}):(\d{2})/.exec(s);
  if (!match) return null;
  const h = Number(match[1]);
  const min = Number(match[2]);
  return h < 24 && min < 60 ? { h, min } : null;
}

export function formatTime(h: number, min: number): string {
  return `${pad(h)}:${pad(min)}`;
}

export function todayIso(now: Date = new Date()): string {
  return toIso({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });
}
