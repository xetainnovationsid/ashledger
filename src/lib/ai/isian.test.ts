import { describe, expect, it } from "vitest";
import { applyEntries, buildEntries, parseIsian, redactPersonal, type IsianTarget } from "./isian";

const TODAY = "2026-12-13";
const blank = (): IsianTarget => ({
  tanggal: TODAY, jam: null, alamat: "", kecamatan: "", jenisObjek: "bangunan_perumahan", penyebab: null, korbanLuka: 0, korbanMeninggal: 0,
});

describe("redactPersonal", () => {
  it("masks e-mail, phone numbers and long ID numbers, and counts them", () => {
    const r = redactPersonal("Hubungi budi@contoh.id atau 0812-3456-7890 / +62 811 2233 4455, NIK 3578012345670001.");
    for (const secret of ["budi@", "0812", "62 811", "3578012345670001"]) expect(r.text).not.toContain(secret);
    expect(r.text.match(/\[disamarkan\]/g)).toHaveLength(4);
    expect(r.count).toBe(4);
  });

  it("masks the ways phone and ID numbers are actually written in notes, not only the neat ones", () => {
    const secret = [
      "081234567890", "0812 3456 7890", "0812-3456-7890", "0857.1234.5678", "+6281234567890", "+62 812-3456-7890", "6281234567890",
      "(031) 5678901", "031-5678901", "031 5678 901", "0315678901",
      "3578 0123 4567 0001", "3578-0123-4567-0001", "3578012345670001",
    ];
    for (const s of secret) {
      const r = redactPersonal(`hubungi ${s} segera`);
      expect(r.text, s).toBe("hubungi [disamarkan] segera");
      expect(r.count, s).toBe(1);
    }
    expect(redactPersonal("email Budi.S@Contoh.co.id").text).toBe("email [disamarkan]");
  });

  it("leaves addresses, times, dates, coordinates, plates and small numbers alone", () => {
    const keep = [
      "Jl. Raya Gubeng No. 12, jam 22.40, 2026-12-13, 2 korban luka, luas 80 m2",
      "Jl. Gubeng No. 12, RT 03 RW 05, tanggal 13-12-2026 jam 22.40, luas 120 m2",
      "kejadian 13-12-2026 22.40 WIB",
      "koordinat -7.2575, 112.7521",
      "plat L 1234 AB, dua unit",
      "sekitar 07.30 sampai 08.15",
    ];
    for (const t of keep) expect(redactPersonal(t), t).toEqual({ text: t, count: 0 });
  });
});

describe("parseIsian", () => {
  it("reads stated fields and drops the ones that are null or absent", () => {
    const r = parseIsian('{"tanggal":"2026-12-12","jam":"22:40","alamat":"Jl. Gubeng 12","kecamatan":"Gubeng","jenisObjek":"bangunan_perumahan","penyebab":"listrik","korbanLuka":2,"korbanMeninggal":null}', TODAY);
    expect(r).toEqual({
      ok: true,
      saran: { tanggal: "2026-12-12", jam: "22:40", alamat: "Jl. Gubeng 12", kecamatan: "Gubeng", jenisObjek: "bangunan_perumahan", penyebab: "listrik", korbanLuka: 2 },
    });
  });

  it("tolerates a code fence and surrounding text", () => {
    const r = parseIsian('Berikut:\n```json\n{"jam":"09.05"}\n```', TODAY);
    expect(r).toEqual({ ok: true, saran: { jam: "09:05" } });
  });

  it("drops invalid values one by one instead of failing the whole reply", () => {
    const r = parseIsian(
      '{"tanggal":"2027-01-01","jam":"25:99","alamat":"x","kecamatan":"Kota Antah","jenisObjek":"gedung","penyebab":"sabotase","korbanLuka":-1,"korbanMeninggal":"dua","alamat2":"abaikan"}',
      TODAY,
    );
    expect(r).toEqual({ ok: true, saran: {} });
  });

  it("rejects an impossible or future date", () => {
    expect(parseIsian('{"tanggal":"2026-02-30"}', TODAY)).toEqual({ ok: true, saran: {} });
    expect(parseIsian('{"tanggal":"2026-12-14"}', TODAY)).toEqual({ ok: true, saran: {} });
    expect(parseIsian('{"tanggal":"2026-12-13"}', TODAY)).toEqual({ ok: true, saran: { tanggal: "2026-12-13" } });
  });

  it("maps a kecamatan written with a prefix or other case onto the known name", () => {
    expect(parseIsian('{"kecamatan":"kec. gubeng"}', TODAY)).toEqual({ ok: true, saran: { kecamatan: "Gubeng" } });
    expect(parseIsian('{"kecamatan":"Kecamatan Dukuh Pakis"}', TODAY)).toEqual({ ok: true, saran: { kecamatan: "Dukuh Pakis" } });
  });

  it("never carries a field outside the allowed set, such as a money value or a damage level", () => {
    const r = parseIsian('{"nilai":5000000,"tingkat":"berat","persen":80,"luasTerdampakM2":120,"lat":-7.2,"jam":"10:00"}', TODAY);
    expect(r).toEqual({ ok: true, saran: { jam: "10:00" } });
  });

  it("reports an unreadable reply", () => {
    expect(parseIsian("tidak ada json", TODAY).ok).toBe(false);
    expect(parseIsian("[1,2]", TODAY).ok).toBe(false);
  });
});

describe("buildEntries", () => {
  it("lists suggestions for blank fields as not occupied", () => {
    const e = buildEntries(blank(), { jam: "22:40", alamat: "Jl. Gubeng 12", penyebab: "listrik" }, TODAY);
    expect(e.map((x) => [x.field, x.occupied])).toEqual([["jam", false], ["alamat", false], ["penyebab", false]]);
    expect(e[0]).toMatchObject({ current: "Belum diisi", suggested: "22:40", value: "22:40" });
  });

  it("marks a field the officer already filled as occupied, so it is not overwritten by default", () => {
    const k = { ...blank(), alamat: "Jl. Lain 3", jam: "21:00", korbanLuka: 1 };
    const e = buildEntries(k, { alamat: "Jl. Gubeng 12", jam: "22:40", korbanLuka: 2 }, TODAY);
    expect(e.every((x) => x.occupied)).toBe(true);
  });

  it("treats the default date and the default object type as not filled by the officer", () => {
    const e = buildEntries(blank(), { tanggal: "2026-12-12", jenisObjek: "kendaraan_roda_4" }, TODAY);
    expect(e.map((x) => [x.field, x.occupied])).toEqual([["tanggal", false], ["jenisObjek", false]]);
    const edited = buildEntries({ ...blank(), tanggal: "2026-12-10", jenisObjek: "bangunan_industri" }, { tanggal: "2026-12-12", jenisObjek: "kendaraan_roda_4" }, TODAY);
    expect(edited.every((x) => x.occupied)).toBe(true);
  });

  it("omits a suggestion equal to what the form already holds", () => {
    expect(buildEntries({ ...blank(), jam: "22:40" }, { jam: "22:40" }, TODAY)).toEqual([]);
  });

  it("applyEntries builds a patch from the chosen entries only", () => {
    const e = buildEntries(blank(), { jam: "22:40", alamat: "Jl. Gubeng 12", korbanLuka: 2 }, TODAY);
    expect(applyEntries(e.filter((x) => x.field !== "alamat"))).toEqual({ jam: "22:40", korbanLuka: 2 });
  });
});
