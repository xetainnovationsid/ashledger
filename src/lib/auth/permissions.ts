import type { Role } from "../calc/status";

export type Action =
  | "kejadian.buat" // create/edit own incidents in the field
  | "kejadian.lihat_semua" // see every officer's incidents
  | "validasi.tinjau" // set final values, validate, return, close
  | "referensi.ubah" // reference data and rules
  | "audit.lihat"
  | "dashboard.lihat";

const MATRIX: Record<Action, Role[]> = {
  "kejadian.buat": ["petugas", "pimpinan", "admin"],
  "kejadian.lihat_semua": ["validator", "pimpinan", "admin"],
  "validasi.tinjau": ["validator", "pimpinan", "admin"],
  "referensi.ubah": ["pimpinan", "admin"],
  "audit.lihat": ["validator", "pimpinan", "admin"],
  "dashboard.lihat": ["pimpinan", "validator", "admin"],
};

/**
 * UI-level permission check. It only shapes what the interface offers; the database (RLS + triggers)
 * remains the source of truth and never relies on this.
 */
export function can(role: Role | null | undefined, action: Action): boolean {
  return !!role && MATRIX[action].includes(role);
}

export const ROLE_LABEL: Record<Role, string> = {
  petugas: "Petugas Investigasi",
  validator: "Validator",
  pimpinan: "Pimpinan",
  admin: "Admin",
};
