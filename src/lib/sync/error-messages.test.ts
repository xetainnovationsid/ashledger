import { describe, expect, it } from "vitest";
import { humanizeSyncError } from "./error-messages";

describe("humanizeSyncError", () => {
  it("explains empty reasons in plain Indonesian", () => {
    expect(humanizeSyncError(null)).toContain("diubah di dua tempat");
    expect(humanizeSyncError("")).toContain("diubah di dua tempat");
  });

  it("translates technical network, auth, and draft revision errors", () => {
    expect(humanizeSyncError("TypeError: Failed to fetch")).toContain("Koneksi internet");
    expect(humanizeSyncError("new row violates row-level security policy")).toContain("Sesi masuk");
    expect(humanizeSyncError("draft_revision_conflict")).toContain("perangkat atau tab lain");
  });

  it("translates server conflict reasons into plain language", () => {
    expect(
      humanizeSyncError("Record ini diubah orang lain di server setelah terakhir diperbarui di perangkat ini."),
    ).toContain("petugas atau validator lain di pusat");
  });

  it("translates Postgres trigger closure/validation codes", () => {
    expect(humanizeSyncError("tutup_ditolak: masih_dalam_pendataan")).toContain("masih dalam pendataan");
    expect(humanizeSyncError("validasi_ditolak: tanpa_komponen_kerugian")).toContain("Belum ada komponen penilaian");
  });
});
