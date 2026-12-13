import { describe, expect, it } from "vitest";
import { buildNarasi, tanggalIndonesia, type NarasiInput } from "./narasi";
import type { Ringkasan, Subtotal } from "./calc/summary";

const zero: Subtotal = { kerugian: { min: 0, tengah: 0, max: 0 }, sebelum: 0, selamat: { min: 0, tengah: 0, max: 0 }, final: null, jumlahDitaksir: 0 } as Subtotal;
const ringkas = (over: Partial<Ringkasan> = {}): Ringkasan => ({ kelompok: [], total: zero, tidakDitaksir: [], ...over });
const base = (): NarasiInput => ({
  tanggal: "2026-12-13", jam: "22:40", alamat: "Jl. Raya Gubeng 12", kecamatan: "Gubeng", jenisObjek: "bangunan_perumahan",
  penyebab: "listrik", luasTerdampakM2: 80, korbanLuka: 2, korbanMeninggal: 0, penilai: "Petugas Uji", taksirCepat: false, kolomTidakDiisi: {},
});
const withLoss = (final: number | null = null): Ringkasan =>
  ringkas({
    total: { ...zero, kerugian: { min: 40_000_000, tengah: 50_000_000, max: 60_000_000 }, final, jumlahDitaksir: 1 } as Subtotal,
    kelompok: [{ kunci: "bangunan", label: "Bangunan", ...zero, kerugian: { min: 40_000_000, tengah: 50_000_000, max: 60_000_000 }, jumlahDitaksir: 1, komponen: [] }],
  });

describe("tanggalIndonesia", () => {
  it("writes the date in Indonesian and leaves anything else alone", () => {
    expect(tanggalIndonesia("2026-12-13")).toBe("13 Desember 2026");
    expect(tanggalIndonesia("2026-01-05")).toBe("5 Januari 2026");
    expect(tanggalIndonesia("bukan tanggal")).toBe("bukan tanggal");
  });
});

describe("buildNarasi", () => {
  it("states the facts the officer entered, and nothing else", () => {
    const t = buildNarasi(base(), withLoss());
    expect(t).toContain("Pada 13 Desember 2026 pukul 22.40 terjadi kebakaran");
    expect(t).toContain("Jl. Raya Gubeng 12, Kecamatan Gubeng");
    expect(t).toContain("Luas terdampak diperkirakan 80 m²");
    expect(t).toContain("Korban luka: 2 orang; korban meninggal dunia: 0 orang (sesuai isian)");
    expect(t).toContain("Penilaian dicatat oleh Petugas Uji");
  });

  it("gives the loss as a range with its centre value, and says it is not validated yet", () => {
    const t = buildNarasi(base(), withLoss());
    expect(t).toMatch(/rentang Rp\s?40\.000\.000 sampai Rp\s?60\.000\.000/);
    expect(t).toMatch(/nilai tengah Rp\s?50\.000\.000/);
    expect(t).toContain("Bangunan: rentang");
    expect(t).toContain("belum divalidasi");
    expect(t).not.toContain("Nilai final");
  });

  it("reports a validated final value only when one exists", () => {
    const t = buildNarasi(base(), withLoss(48_000_000));
    expect(t).toMatch(/Nilai final yang telah ditetapkan validator: Rp\s?48\.000\.000/);
    expect(t).not.toContain("belum divalidasi");
  });

  it("does not claim a loss when nothing has been assessed", () => {
    const t = buildNarasi(base(), ringkas());
    expect(t).toContain("Belum ada komponen yang ditaksir");
    expect(t).not.toMatch(/rentang Rp/);
  });

  it("says a blank field is blank and quotes the recorded reason instead of inventing a value", () => {
    const k = { ...base(), jam: null, penyebab: null, luasTerdampakM2: null, alamat: "", kecamatan: "", kolomTidakDiisi: { jam: "saksi tidak ingat", penyebab: "menunggu hasil lab", luasTerdampakM2: "akses ditutup" } };
    const t = buildNarasi(k, ringkas());
    expect(t).toContain("di lokasi yang alamatnya belum dicatat");
    expect(t).toContain("Jam kejadian belum diisi (alasan tercatat: saksi tidak ingat)");
    expect(t).toContain("Penyebab belum ditentukan (alasan tercatat: menunggu hasil lab)");
    expect(t).toContain("Luas terdampak belum diisi (alasan tercatat: akses ditutup)");
    expect(t).not.toContain("pukul");
  });

  it("describes a cause under investigation without naming one", () => {
    expect(buildNarasi({ ...base(), penyebab: "dalam_penyelidikan" }, ringkas())).toContain("Penyebab masih dalam penyelidikan");
  });

  it("lists components deliberately not assessed with their reason", () => {
    const t = buildNarasi(base(), ringkas({ tidakDitaksir: [{ id: "a", kategori: "lahan", alasan: "tidak ada kerusakan" }, { id: "b", kategori: "kendaraan", alasan: "" }] }));
    expect(t).toContain("tidak ada kerusakan");
    expect(t).toContain("alasan belum diisi");
  });

  it("flags a quick assessment as needing validator review", () => {
    expect(buildNarasi({ ...base(), taksirCepat: true }, withLoss())).toContain("wajib ditinjau validator");
  });

  it("is deterministic", () => {
    expect(buildNarasi(base(), withLoss())).toBe(buildNarasi(base(), withLoss()));
  });
});
