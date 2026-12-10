/**
 * Pull-cursor helpers. Pure functions, no DB or UI dependencies.
 *
 * The pull asks the server for rows with `updated_at > cursor`. That alone loses rows in two ways:
 *  1. A transaction stamps `updated_at` when it starts but becomes visible only when it commits, so a row can
 *     appear with a timestamp older than a cursor that has already moved past it.
 *  2. Row-level security can make old rows visible without touching `updated_at` (for example when a user's role
 *     changes), so a cursor that already moved on never reaches them.
 * The fix is to re-read a small overlap window (re-applying a row is a no-op: the engine skips unchanged stamps)
 * and to start from scratch whenever the user's role changes.
 */
import type { Role } from "../calc/status";

/** How far back each pull re-reads, to catch rows that committed late. */
export const PULL_OVERLAP_MS = 5 * 60 * 1000;

/** Bump to force every device to do one full pull on its next sync (e.g. after a pull bug fix). */
const CURSOR_VERSION = "v2";

/** The cursor is scoped to user AND role: a new role can see different rows, so it must pull from the start. */
export function cursorStorageKey(base: string, userId: string, role: Role): string {
  return `${base}.${CURSOR_VERSION}.${userId}.${role}`;
}

/** The timestamp to query from: the stored cursor minus the overlap window; null means a full pull. */
export function pullFloor(cursor: string | null, overlapMs: number = PULL_OVERLAP_MS): string | null {
  if (!cursor) return null;
  const t = Date.parse(cursor);
  if (Number.isNaN(t)) return null;
  return new Date(t - overlapMs).toISOString();
}
