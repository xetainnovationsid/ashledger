import type { KejadianLocal } from "./db/local";

/**
 * Which records the city-wide dashboards count. For a signed-in account that syncs, only records the server holds
 * (synced, not demo), so every account sees the same picture of what reached the server rather than its own device's
 * copy. A demo session has no server, so it counts everything on the device.
 */
export interface DashboardScope {
  rows: KejadianLocal[];
  /** Submitted records on this device left out because the server does not hold them (yet): not synced, or demo. */
  excluded: { belumTersinkron: number; demo: number };
}

export function dashboardScope(all: readonly KejadianLocal[], serverBacked: boolean): DashboardScope {
  if (!serverBacked) return { rows: [...all], excluded: { belumTersinkron: 0, demo: 0 } };
  const rows: KejadianLocal[] = [];
  const excluded = { belumTersinkron: 0, demo: 0 };
  for (const k of all) {
    if (!k.isDummy && k.syncState === "tersinkron") rows.push(k);
    else if (k.status === "draft") continue; // drafts are never part of a dashboard
    else if (k.isDummy) excluded.demo += 1;
    else excluded.belumTersinkron += 1;
  }
  return { rows, excluded };
}
