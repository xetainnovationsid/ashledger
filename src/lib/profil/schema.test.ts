import { describe, expect, it } from "vitest";
import { EMPTY_PROFIL_FORM, initials, parseProfil, profilToForm } from "./schema";

const valid = { ...EMPTY_PROFIL_FORM, nama: "  Iqbal  " };

describe("parseProfil", () => {
  it("trims the name and turns blank optional fields into null", () => {
    const res = parseProfil(valid);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.nama).toBe("Iqbal");
      expect(res.data.nip).toBeNull();
      expect(res.data.jabatan).toBeNull();
      expect(res.data.status_kepegawaian).toBeNull();
    }
  });

  it("requires a name", () => {
    const res = parseProfil({ ...valid, nama: "   " });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.nama).toBeDefined();
  });

  it("accepts an 18-digit NIP written with spaces", () => {
    const res = parseProfil({ ...valid, nip: "1990 0101 2015 0110 01" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.nip).toBe("199001012015011001");
  });

  it("rejects an NIP that is not 18 digits", () => {
    const res = parseProfil({ ...valid, nip: "12345" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.nip).toBeDefined();
  });

  it("rejects an unknown employment status", () => {
    const res = parseProfil({ ...valid, status_kepegawaian: "honorer" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.status_kepegawaian).toBeDefined();
  });

  it("accepts a known status and a phone number", () => {
    const res = parseProfil({ ...valid, status_kepegawaian: "pns", telepon: "+62 812-3456-7890" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.status_kepegawaian).toBe("pns");
  });

  it("rejects a phone number with letters", () => {
    const res = parseProfil({ ...valid, telepon: "08abc" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.telepon).toBeDefined();
  });

  it("limits the job title length", () => {
    const res = parseProfil({ ...valid, jabatan: "x".repeat(121) });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.jabatan).toBeDefined();
  });
});

describe("profilToForm", () => {
  it("turns null fields into empty strings", () => {
    const form = profilToForm({
      nama: "Iqbal",
      nip: null,
      jabatan: "Kepala Bidang",
      pangkat_golongan: null,
      status_kepegawaian: "pns",
      unit_kerja: null,
      telepon: null,
    });
    expect(form.nip).toBe("");
    expect(form.jabatan).toBe("Kepala Bidang");
    expect(form.status_kepegawaian).toBe("pns");
  });
});

describe("initials", () => {
  it("uses the first and last word", () => {
    expect(initials("Budi Santoso Putra")).toBe("BP");
  });
  it("handles a single word and an empty name", () => {
    expect(initials("iqbal")).toBe("I");
    expect(initials("   ")).toBe("?");
  });
});
