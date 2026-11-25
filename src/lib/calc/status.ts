export type StatusKejadian = "draft" | "diajukan" | "divalidasi" | "dikembalikan" | "ditutup";
export type Role = "petugas" | "validator" | "pimpinan" | "admin";

const TRANSITIONS: Record<StatusKejadian, Partial<Record<StatusKejadian, Role[]>>> = {
  draft: { diajukan: ["petugas", "admin"] },
  diajukan: { divalidasi: ["validator", "admin"], dikembalikan: ["validator", "admin"] },
  dikembalikan: { diajukan: ["petugas", "admin"] },
  divalidasi: { ditutup: ["validator", "admin"], dikembalikan: ["validator", "admin"] },
  ditutup: {},
};

/** Mirrors the guard trigger in supabase/migrations (the database stays the source of truth). */
export function canTransition(from: StatusKejadian, to: StatusKejadian, role: Role): boolean {
  return TRANSITIONS[from][to]?.includes(role) ?? false;
}

export function nextStatuses(from: StatusKejadian, role: Role): StatusKejadian[] {
  return (Object.keys(TRANSITIONS[from]) as StatusKejadian[]).filter((to) => canTransition(from, to, role));
}

/** Returning a record to the officer requires a comment explaining why. */
export function returnRequiresComment(to: StatusKejadian): boolean {
  return to === "dikembalikan";
}
