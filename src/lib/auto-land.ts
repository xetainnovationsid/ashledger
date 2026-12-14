/**
 * For building incidents, picking a kelurahan adds an empty Lahan component so the reference land price shows up in the
 * asset step without the officer searching for it. It happens only at the moment the location becomes known (or the
 * object type becomes a building), never on every render, so a component the officer removed does not come back.
 * The officer can still remove it or mark it "tidak ditaksir" with a reason. Pure; no UI or DB.
 */
import { emptyComponent, type ComponentDraft } from "./calc/assess";
import { findLandPrice } from "./land-reference";

interface Located {
  jenisObjek: string;
  kecamatan: string;
  kelurahan: string;
  komponen: ComponentDraft[];
}

const isBuilding = (jenis: string) => jenis.startsWith("bangunan");
const hasLandPrice = (k: Pick<Located, "kecamatan" | "kelurahan">) => findLandPrice(k.kecamatan, k.kelurahan) !== null;

/** The patch to store: `patch` itself, plus a new Lahan component when it makes a building incident's land price known. */
export function withAutoLand<T extends Partial<Located>>(current: Located, patch: T, newId: () => string): T & { komponen?: ComponentDraft[] } {
  const next = { ...current, ...patch };
  const becameKnown = hasLandPrice(next) && (!hasLandPrice(current) || !isBuilding(current.jenisObjek));
  if (!isBuilding(next.jenisObjek) || !becameKnown) return patch;
  if (next.komponen.some((c) => c.kategori === "lahan")) return patch;
  return { ...patch, komponen: [...next.komponen, emptyComponent(newId(), "lahan")] };
}
