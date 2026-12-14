import { describe, expect, it } from "vitest";
import { can } from "./permissions";

describe("can", () => {
  it("lets officers, pimpinan, and admins create incidents", () => {
    expect(can("petugas", "kejadian.buat")).toBe(true);
    expect(can("pimpinan", "kejadian.buat")).toBe(true);
    expect(can("admin", "kejadian.buat")).toBe(true);
    expect(can("validator", "kejadian.buat")).toBe(false);
  });
  it("keeps validation to validators, pimpinan, and admins", () => {
    expect(can("validator", "validasi.tinjau")).toBe(true);
    expect(can("pimpinan", "validasi.tinjau")).toBe(true);
    expect(can("admin", "validasi.tinjau")).toBe(true);
    expect(can("petugas", "validasi.tinjau")).toBe(false);
  });
  it("keeps reference data to pimpinan/admins and audit to reviewers", () => {
    expect(can("admin", "referensi.ubah")).toBe(true);
    expect(can("pimpinan", "referensi.ubah")).toBe(true);
    expect(can("system_admin", "referensi.ubah")).toBe(true);
    expect(can("validator", "referensi.ubah")).toBe(false);
    expect(can("pimpinan", "audit.lihat")).toBe(true);
    expect(can("petugas", "audit.lihat")).toBe(false);
  });
  it("restricts user management to pimpinan and system_admin", () => {
    expect(can("system_admin", "pengguna.kelola")).toBe(true);
    expect(can("pimpinan", "pengguna.kelola")).toBe(true);
    expect(can("admin", "pengguna.kelola")).toBe(false);
    expect(can("validator", "pengguna.kelola")).toBe(false);
    expect(can("petugas", "pengguna.kelola")).toBe(false);
  });
  it("lets petugas and reviewers view dashboard recap", () => {
    expect(can("petugas", "dashboard.lihat")).toBe(true);
    expect(can("validator", "dashboard.lihat")).toBe(true);
    expect(can("pimpinan", "dashboard.lihat")).toBe(true);
  });
  it("denies everything without a role", () => {
    expect(can(null, "dashboard.lihat")).toBe(false);
    expect(can(undefined, "kejadian.buat")).toBe(false);
  });
  it("restricts berkas publishing to validator, admin, and system_admin", () => {
    expect(can("validator", "berkas.terbitkan")).toBe(true);
    expect(can("admin", "berkas.terbitkan")).toBe(true);
    expect(can("system_admin", "berkas.terbitkan")).toBe(true);
    expect(can("pimpinan", "berkas.terbitkan")).toBe(false);
    expect(can("petugas", "berkas.terbitkan")).toBe(false);
    expect(can(null, "berkas.terbitkan")).toBe(false);
    expect(can(undefined, "berkas.terbitkan")).toBe(false);
  });
});
