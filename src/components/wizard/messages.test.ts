import { describe, expect, it } from "vitest";
import { emptyComponent } from "@/lib/calc/assess";
import { describeBelumSiap, describeWajibKosong } from "./messages";

describe("describeWajibKosong", () => {
  it("names every blank required field and where to fix it", () => {
    const text = describeWajibKosong(["jam", "lat", "lng"]);
    expect(text).toContain("jam kejadian, lintang, bujur");
    expect(text).toContain("langkah “Kejadian”");
  });

  it("does not name fields that were not passed", () => {
    expect(describeWajibKosong(["penyebab"])).not.toContain("luas terdampak");
  });
});

describe("describeBelumSiap: lengkapi", () => {
  const c = emptyComponent("c1", "bangunan");

  it("names the missing fields and the steps to open instead of a generic sentence", () => {
    const text = describeBelumSiap("lengkapi:c1", [c], () => ["luas", "kelas_bangunan", "tingkat_kerusakan"]);
    expect(text).toContain("luas terdampak, kelas bangunan, tingkat kerusakan");
    expect(text).toContain("“Aset terdampak”");
    expect(text).toContain("“Tingkat kerusakan”");
  });

  it("falls back to the generic sentence when no details are given", () => {
    expect(describeBelumSiap("lengkapi:c1", [c])).toBe("Bangunan: data penilaian belum lengkap.");
  });
});

describe("describeBelumSiap", () => {
  it("explains why a mandatory object type is still blocked and what to change", () => {
    const text = describeBelumSiap("taksiran_wajib", [emptyComponent("c1", "bangunan")]);
    expect(text).toContain("Tidak ditaksir");
    expect(text).toContain("Aset terdampak");
  });
});
