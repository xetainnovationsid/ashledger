import { describe, expect, it } from "vitest";
import { can } from "./permissions";

describe("can", () => {
  it("lets only officers and admins create incidents", () => {
    expect(can("petugas", "kejadian.buat")).toBe(true);
    expect(can("admin", "kejadian.buat")).toBe(true);
    expect(can("validator", "kejadian.buat")).toBe(false);
    expect(can("pimpinan", "kejadian.buat")).toBe(false);
  });
  it("keeps validation to validators and admins", () => {
    expect(can("validator", "validasi.tinjau")).toBe(true);
    expect(can("petugas", "validasi.tinjau")).toBe(false);
    expect(can("pimpinan", "validasi.tinjau")).toBe(false);
  });
  it("keeps reference data to admins and audit to reviewers", () => {
    expect(can("admin", "referensi.ubah")).toBe(true);
    expect(can("validator", "referensi.ubah")).toBe(false);
    expect(can("pimpinan", "audit.lihat")).toBe(true);
    expect(can("petugas", "audit.lihat")).toBe(false);
  });
  it("denies everything without a role", () => {
    expect(can(null, "dashboard.lihat")).toBe(false);
    expect(can(undefined, "kejadian.buat")).toBe(false);
  });
});
