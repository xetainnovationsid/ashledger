import type { Kewajiban } from "./types";

export interface TaksiranRule {
  jenisObjek: string;
  kewajiban: Kewajiban;
  /** Mandatory when kewajiban = tidak_ditaksir. */
  alasan?: string;
}

export interface DecisionCheck {
  ok: boolean;
  /** Machine-readable reason code when not ok. */
  masalah?: "taksiran_wajib" | "alasan_wajib" | "aturan_tidak_ditemukan";
}

/** Finds the admin rule for an object type. Returns undefined if none is configured. */
export function findRule(rules: TaksiranRule[], jenisObjek: string): TaksiranRule | undefined {
  return rules.find((r) => r.jenisObjek === jenisObjek);
}

/**
 * Checks an officer's decision against the admin rule.
 * - wajib: must be assessed; "tidak ditaksir" is rejected.
 * - opsional / tidak_ditaksir: "tidak ditaksir" is allowed but needs a recorded reason.
 * A gap is never silent: skipping always requires a reason.
 */
export function checkDecision(
  rules: TaksiranRule[],
  jenisObjek: string,
  keputusan: "ditaksir" | "tidak_ditaksir",
  alasan?: string,
): DecisionCheck {
  const rule = findRule(rules, jenisObjek);
  if (!rule) return { ok: false, masalah: "aturan_tidak_ditemukan" };
  if (keputusan === "ditaksir") return { ok: true };
  if (rule.kewajiban === "wajib") return { ok: false, masalah: "taksiran_wajib" };
  if (!alasan || alasan.trim() === "") return { ok: false, masalah: "alasan_wajib" };
  return { ok: true };
}
