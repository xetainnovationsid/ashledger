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

describe("describeBelumSiap", () => {
  it("explains why a mandatory object type is still blocked and what to change", () => {
    const text = describeBelumSiap("taksiran_wajib", [emptyComponent("c1", "bangunan")]);
    expect(text).toContain("Tidak ditaksir");
    expect(text).toContain("Aset terdampak");
  });
});
