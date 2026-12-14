import type { Role } from "../calc/status";

export type Action =
  | "kejadian.buat" // create/edit own incidents in the field
  | "kejadian.lihat_semua" // see every officer's incidents
  | "validasi.tinjau" // set final values, validate, return, close
  | "referensi.ubah" // reference data and rules
  | "pengguna.kelola" // view users, last login, and assign roles
  | "audit.lihat"
  | "dashboard.lihat"
  | "berkas.terbitkan"; // issue a verifiable document with token and QR

const MATRIX: Record<Action, Role[]> = {
  "kejadian.buat": ["petugas", "pimpinan", "admin", "system_admin"],
  "kejadian.lihat_semua": ["validator", "pimpinan", "admin", "system_admin"],
  "validasi.tinjau": ["validator", "pimpinan", "admin", "system_admin"],
  "referensi.ubah": ["pimpinan", "admin", "system_admin"],
  "pengguna.kelola": ["pimpinan", "system_admin"],
  "audit.lihat": ["validator", "pimpinan", "admin", "system_admin"],
  "dashboard.lihat": ["petugas", "pimpinan", "validator", "admin", "system_admin"],
  "berkas.terbitkan": ["validator", "admin", "system_admin"],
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
  admin: "System Admin", // legacy value; merged into system_admin
  system_admin: "System Admin",
};
