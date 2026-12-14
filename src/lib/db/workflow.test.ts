import "fake-indexeddb/auto";
import Dexie from "dexie";
import { beforeEach, describe, expect, it } from "vitest";
import { emptyComponent, type ComponentDraft } from "../calc/assess";
import { validateReference } from "../calc/reference";
import { DPKP_BANGUNAN_REFERENCE, PLACEHOLDER_REFERENCE as REF, PLACEHOLDER_REFERENCE_V0 } from "../ref/placeholder";
import { addFoto, createDraft, db, deleteDraft, resetDbForTests, saveKejadian, WorkflowError, type KejadianLocal } from "./local";
import {
  activateVersion, createVersionFrom, deleteVersion, ensureReferenceSeeded, getActiveVersion, saveVersion,
} from "./reference-store";
import {
  ajukan, closureOf, kembalikan, referenceFor, tandaiPendataanSelesai, tetapkanNilaiFinal, tutup, validasi, type ActorR,
} from "./workflow";

const petugas: ActorR = { userId: "u-petugas", nama: "Petugas Uji", role: "petugas" };
const validator: ActorR = { userId: "u-validator", nama: "Validator Uji", role: "validator" };
const admin: ActorR = { userId: "u-admin", nama: "Admin Uji", role: "admin" };
const pimpinan: ActorR = { userId: "u-pimpinan", nama: "Pimpinan Uji", role: "pimpinan" };

const building = (over: Partial<ComponentDraft> = {}): ComponentDraft => ({
  ...emptyComponent("b1", "bangunan"),
  luasM2: 100, kelasBangunan: "Hunian sederhana", umurTahun: 10, tingkat: "sedang", basis: "verifikasi_lapangan", ...over,
});

const get = async (id: string) => (await db().kejadian.get(id)) as KejadianLocal;
const audits = async (id: string) => (await db().audit.where("recordId").equals(id).sortBy("waktu"));

async function code<T>(p: Promise<T>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof WorkflowError) return e.code;
    throw e;
  }
  return "ok";
}

/** A complete draft created by the officer, ready to submit. */
async function readyDraft(over: Partial<KejadianLocal> = {}): Promise<string> {
  await ensureReferenceSeeded();
  const id = await createDraft(petugas, REF.versi.id);
  const k = await get(id);
  await saveKejadian({
    ...k, jam: "19:30", lat: -7.25, lng: 112.75, luasTerdampakM2: 100, penyebab: "listrik", alamat: "Jl. Contoh (dummy)",
    kecamatan: "Gubeng", isDummy: true, komponen: [building()], ...over,
  }, petugas);
  return id;
}

beforeEach(async () => {
  resetDbForTests();
  await Dexie.delete("ashledger");
});

describe("audit trail", () => {
  it("keeps draft edits out of the audit and coalesces redacted submitted edits", async () => {
    const id = await readyDraft();
    expect(await audits(id)).toHaveLength(0);

    const k = await get(id);
    await saveKejadian({ ...k, alamat: "A" }, petugas);
    await saveKejadian({ ...k, alamat: "AB" }, petugas);
    await saveKejadian({ ...k, alamat: "ABC" }, petugas);
    expect(await audits(id)).toHaveLength(0);
    await ajukan(id, REF, petugas);
    const submitted = await get(id);
    await saveKejadian({ ...submitted, alamat: "Alamat baru" }, petugas);
    await saveKejadian({ ...submitted, alamat: "Alamat akhir" }, petugas);
    const log = await audits(id);
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ aksi: "UPDATE", userId: petugas.userId, userNama: petugas.nama, tabel: "kejadian" });
    expect(log[1]).toMatchObject({ aksi: "UPDATE", nilaiLama: { alamat: "[disamarkan]" }, nilaiBaru: { alamat: "[disamarkan]" } });
  });

  it("keeps a separate entry when a different person edits", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    const k = await get(id);
    await saveKejadian({ ...k, alamat: "A" }, petugas);
    await saveKejadian({ ...k, alamat: "B" }, admin);
    expect(await audits(id)).toHaveLength(3);
  });

  it("flattens component edits and never logs autosave noise", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    const k = await get(id);
    await saveKejadian({ ...k, step: 3 }, petugas);
    const before = (await audits(id)).length;
    await saveKejadian({ ...k, step: 2 }, petugas);
    expect((await audits(id)).length).toBe(before);
    await saveKejadian({ ...k, komponen: [{ ...k.komponen[0], luasM2: 120 }] }, petugas);
    const last = (await audits(id)).at(-1)!;
    expect(Object.keys(last.nilaiBaru!)).toContain("komponen[b1].luasM2");
  });

  it("redacts legacy local audit values during the Dexie upgrade", async () => {
    const legacy = new Dexie("ashledger");
    legacy.version(1).stores({ kejadian: "id, status, tanggal, updatedAt", foto: "id, kejadianId, komponenId" });
    legacy.version(2).stores({
      kejadian: "id, status, tanggal, updatedAt", foto: "id, kejadianId, komponenId",
      audit: "id, recordId, tabel, waktu", komentar: "id, kejadianId", refVersi: "id, aktif",
    });
    await legacy.open();
    await legacy.table("audit").add({
      id: "legacy-audit", tabel: "kejadian", recordId: "legacy-record", aksi: "UPDATE", userId: null,
      userNama: "Petugas", waktu: "2026-01-01T00:00:00.000Z",
      nilaiLama: { alamat: "Alamat lama", lat: -7.2 }, nilaiBaru: { catatanTidakLangsung: "Catatan lama" }, refVersiId: null,
    });
    legacy.close();
    resetDbForTests();
    const entry = await db().audit.get("legacy-audit");
    expect(entry?.nilaiLama).toEqual({ alamat: "[disamarkan]", lat: "[disamarkan]" });
    expect(entry?.nilaiBaru).toEqual({ catatanTidakLangsung: "[disamarkan]" });
  });

  it("deletes an offline draft and its photo without retaining audit payloads", async () => {
    const id = await readyDraft();
    await addFoto({ kejadianId: id, komponenId: null, keterangan: "Catatan pribadi", blob: new Blob(["photo"]) }, petugas);
    expect(await audits(id)).toHaveLength(0);
    await deleteDraft(id);
    expect(await audits(id)).toHaveLength(0);
    expect(await db().kejadian.get(id)).toBeUndefined();
    expect(await db().foto.where("kejadianId").equals(id).count()).toBe(0);
  });
});

describe("workflow: submit, review, close", () => {
  it("completes the full flow and leaves an auditable, immutable record", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    let k = await get(id);
    expect(k.status).toBe("diajukan");
    expect(k.snapshot?.refLabel).toBe(REF.versi.label);
    const awal = k.snapshot!.komponen[0].nilaiAwal!;
    expect(awal).toBeGreaterThan(0);

    await tetapkanNilaiFinal(id, "b1", awal, "", validator);
    await validasi(id, validator);
    await tutup(id, validator);
    k = await get(id);
    expect(k.status).toBe("ditutup");
    expect(k.ditutupPada).not.toBeNull();
    expect(k.komponen[0]).toMatchObject({ nilaiFinal: awal, validatorId: validator.userId, validatorNama: validator.nama });
    expect(k.komponen[0].tanggalValidasi).toBeTruthy();

    const statuses = (await audits(id)).filter((a) => a.aksi === "UPDATE" && a.nilaiBaru && "status" in a.nilaiBaru).map((a) => [a.userNama, a.nilaiBaru!.status]);
    expect(statuses).toEqual([[petugas.nama, "diajukan"], [validator.nama, "divalidasi"], [validator.nama, "ditutup"]]);
    expect((await audits(id)).every((a) => a.refVersiId !== null)).toBe(true);

    expect(await code(saveKejadian({ ...k, alamat: "ubah" }, admin))).toBe("record_sudah_ditutup");
    expect(await code(kembalikan(id, "x", validator))).toBe("record_sudah_ditutup");
  });

  it("does not let a status change bypass the workflow", async () => {
    const id = await readyDraft();
    const k = await get(id);
    expect(await code(saveKejadian({ ...k, status: "ditutup" }, admin))).toBe("gunakan_alur");
    expect((await get(id)).status).toBe("draft");
  });

  it("rejects incomplete submissions and other officers", async () => {
    const id = await readyDraft({ komponen: [building({ basis: null })] });
    expect(await code(ajukan(id, REF, petugas))).toBe("belum_lengkap");
    const ok = await readyDraft();
    expect(await code(ajukan(ok, REF, { ...petugas, userId: "u-lain" }))).toBe("bukan_pemilik");
    expect(await code(ajukan(ok, REF, validator))).toBe("transisi_tidak_valid");
    const noName = await readyDraft({ penilai: "" });
    expect(await code(ajukan(noName, REF, petugas))).toBe("penilai_wajib");
  });

  it("only lets reviewers set final values, with a reason when it differs", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    const awal = (await get(id)).snapshot!.komponen[0].nilaiAwal!;
    expect(await code(tetapkanNilaiFinal(id, "b1", awal, "", petugas))).toBe("hanya_validator");
    expect(await code(tetapkanNilaiFinal(id, "b1", awal + 1, "  ", validator))).toBe("alasan_revisi_wajib");
    expect(await code(tetapkanNilaiFinal(id, "b1", -5, "x", validator))).toBe("nilai_tidak_valid");
    expect(await code(tetapkanNilaiFinal(id, "zzz", 1, "x", validator))).toBe("komponen_tidak_valid");
    await tetapkanNilaiFinal(id, "b1", awal - 1_000_000, "Hasil verifikasi lapangan", validator);
    expect((await get(id)).komponen[0]).toMatchObject({ nilaiFinal: awal - 1_000_000, alasanRevisi: "Hasil verifikasi lapangan" });
  });

  it("does not let the assessor validate their own record (except system_admin)", async () => {
    const id = await readyDraft();
    // The record was created by the officer account; an admin using that same account cannot also validate.
    await ajukan(id, REF, petugas);
    const awal = (await get(id)).snapshot!.komponen[0].nilaiAwal!;
    expect(await code(tetapkanNilaiFinal(id, "b1", awal, "", { ...admin, userId: petugas.userId }))).toBe("validator_sama_dengan_penilai");
    expect(await code(validasi(id, { ...validator, userId: petugas.userId }))).toBe("validator_sama_dengan_penilai");

    const sysAdminOwn = { userId: petugas.userId, nama: "SysAdmin", role: "system_admin" as const };
    await tetapkanNilaiFinal(id, "b1", awal, "", sysAdminOwn);
    await validasi(id, sysAdminOwn);
    expect((await get(id)).status).toBe("divalidasi");
  });

  it("refuses validation until final values are set, with a calm explanation", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    try {
      await validasi(id, validator);
      expect.unreachable();
    } catch (e) {
      expect((e as WorkflowError).code).toBe("validasi_ditolak");
      expect((e as Error).message).toContain("belum divalidasi");
    }
  });

  it("requires a comment to return a record, stores it, and voids validation when the basis changes", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    const awal = (await get(id)).snapshot!.komponen[0].nilaiAwal!;
    await tetapkanNilaiFinal(id, "b1", awal, "", validator);
    expect(await code(kembalikan(id, "  ", validator))).toBe("komentar_wajib");
    await kembalikan(id, "Mohon cek luas bangunan", validator);
    let k = await get(id);
    expect(k.status).toBe("dikembalikan");
    expect(k.catatanPengembalian).toBe("Mohon cek luas bangunan");
    expect(await db().komentar.where("kejadianId").equals(id).count()).toBe(1);

    // Officer changes the area -> a new submission voids the earlier validation.
    await saveKejadian({ ...k, komponen: [{ ...k.komponen[0], luasM2: 80 }] }, petugas);
    await ajukan(id, REF, petugas);
    k = await get(id);
    expect(k.status).toBe("diajukan");
    expect(k.catatanPengembalian).toBeNull();
    expect(k.komponen[0]).toMatchObject({ nilaiFinal: null, validatorId: null, tanggalValidasi: null });
  });

  it("keeps validation when a returned record is resubmitted without changing the valuation", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    const awal = (await get(id)).snapshot!.komponen[0].nilaiAwal!;
    await tetapkanNilaiFinal(id, "b1", awal, "", validator);
    await kembalikan(id, "Lengkapi foto", validator);
    await ajukan(id, REF, petugas);
    expect((await get(id)).komponen[0].nilaiFinal).toBe(awal);
  });

  it("blocks closing while required fields are blank or data collection continues", async () => {
    const id = await readyDraft({ jam: null, lat: null, lng: null });
    await ajukan(id, REF, petugas);
    const awal = (await get(id)).snapshot!.komponen[0].nilaiAwal!;
    await tetapkanNilaiFinal(id, "b1", awal, "", validator);
    expect(await code(validasi(id, validator))).toBe("validasi_ditolak");

    // Recording the reason (a decision, not invented data) makes it eligible.
    let k = await get(id);
    await kembalikan(id, "Catat alasan kolom kosong", validator);
    k = await get(id);
    await saveKejadian({
      ...k, kolomTidakDiisi: { jam: "Saksi tidak ingat", lat: "Tanpa GPS", lng: "Tanpa GPS" },
      pendataanBerlanjut: true, tindakLanjutTanggal: "2026-12-01",
    }, petugas);
    await ajukan(id, REF, petugas);
    await validasi(id, validator);
    expect(await code(tutup(id, validator))).toBe("tutup_ditolak");
    expect(closureOf(await get(id), REF, true).masalah).toEqual(["masih_dalam_pendataan"]);
    await tandaiPendataanSelesai(id, validator);
    await tutup(id, validator);
    expect((await get(id)).status).toBe("ditutup");
  });

  it("needs an assessed component for a mandatory object type", async () => {
    const skipped = { ...building(), keputusan: "tidak_ditaksir" as const, alasanTidakDitaksir: "Tidak ada akses" };
    const id = await readyDraft({ komponen: [skipped] });
    expect(await code(ajukan(id, REF, petugas))).toBe("belum_lengkap");
  });
});

describe("reference store", () => {
  const adminActor = { userId: admin.userId, nama: admin.nama, role: "admin" };

  it("seeds the versions once; the DPKP building version is the active one and the placeholders stay locked", async () => {
    await ensureReferenceSeeded();
    await ensureReferenceSeeded();
    const all = await db().refVersi.toArray();
    expect(all).toHaveLength(3);
    const active = (await getActiveVersion())!;
    expect(active.id).toBe(DPKP_BANGUNAN_REFERENCE.versi.id);
    expect(active.aktif && active.terkunci).toBe(true);
    expect(active.status).toBe("tervalidasi");
    expect(all.filter((v) => v.aktif)).toHaveLength(1);
    expect((await db().refVersi.get(REF.versi.id))).toMatchObject({ aktif: false, terkunci: true, status: "perlu_divalidasi" });
    expect(active.data.kerusakan.map((k) => k.tingkat)).toEqual(["tidak_ada", "terdampak", "ringan", "berat", "hancur"]);
    const first = all.find((v) => v.id === PLACEHOLDER_REFERENCE_V0.versi.id)!;
    expect(first).toMatchObject({ aktif: false, terkunci: true });
    expect(first.data.kerusakan.map((k) => k.tingkat)).toContain("hangus_total");
  });

  it("upgrades an install that only has the first version, without touching an admin's own active version", async () => {
    // An older install: only the first placeholder, active.
    await db().refVersi.add({
      id: PLACEHOLDER_REFERENCE_V0.versi.id, label: PLACEHOLDER_REFERENCE_V0.versi.label, sumber: "", catatan: "", status: "perlu_divalidasi",
      aktif: true, terkunci: true, dibuatPada: "2026-11-25T00:00:00Z", dibuatOleh: null, data: structuredClone(PLACEHOLDER_REFERENCE_V0),
    });
    await ensureReferenceSeeded();
    expect((await getActiveVersion())!.id).toBe(DPKP_BANGUNAN_REFERENCE.versi.id);
    expect((await db().refVersi.get(PLACEHOLDER_REFERENCE_V0.versi.id))!.aktif).toBe(false);
  });

  it("upgrades an install whose active version is the damage-band placeholder", async () => {
    await db().refVersi.add({
      id: REF.versi.id, label: REF.versi.label, sumber: "", catatan: "", status: "perlu_divalidasi",
      aktif: true, terkunci: true, dibuatPada: "2026-11-26T00:00:00Z", dibuatOleh: null, data: structuredClone(REF),
    });
    await ensureReferenceSeeded();
    expect((await getActiveVersion())!.id).toBe(DPKP_BANGUNAN_REFERENCE.versi.id);
    expect((await db().refVersi.get(REF.versi.id))!.aktif).toBe(false);
  });

  it("validates only the building rows; vehicles and non-building objects are out of scope and stay flagged", () => {
    const d = DPKP_BANGUNAN_REFERENCE;
    expect(validateReference(d)).toEqual([]);
    expect(d.versi.status).toBe("tervalidasi");
    for (const x of [...d.hargaSatuan, ...d.depresiasi, ...d.kerusakan]) expect(x.status).toBe("tervalidasi");
    for (const a of d.aturan) {
      if (a.jenisObjek.startsWith("bangunan_")) {
        expect(a).toMatchObject({ kewajiban: "wajib", status: "tervalidasi" });
      } else {
        expect(a).toMatchObject({ kewajiban: "tidak_ditaksir", status: "perlu_divalidasi" });
        expect(a.alasan.trim()).not.toBe("");
      }
    }
    // The figures are unchanged from the placeholder; only status and source differ.
    expect(d.hargaSatuan.map((h) => h.hargaPerM2)).toEqual(REF.hargaSatuan.map((h) => h.hargaPerM2));
    expect(d.kerusakan.map((k) => [k.min, k.tengah, k.max])).toEqual(REF.kerusakan.map((k) => [k.min, k.tengah, k.max]));
  });

  it("keeps a version the admin activated themselves", async () => {
    const own = structuredClone(PLACEHOLDER_REFERENCE_V0);
    own.versi = { ...own.versi, id: "milik-admin", label: "Versi admin" };
    await db().refVersi.add({
      id: "milik-admin", label: "Versi admin", sumber: "", catatan: "", status: "tervalidasi",
      aktif: true, terkunci: true, dibuatPada: "2026-11-25T00:00:00Z", dibuatOleh: null, data: own,
    });
    await ensureReferenceSeeded();
    expect((await getActiveVersion())!.id).toBe("milik-admin");
    expect((await db().refVersi.get(REF.versi.id))!.aktif).toBe(false);
  });

  it("only admins can create versions; labels must be unique", async () => {
    await ensureReferenceSeeded();
    const from = (await getActiveVersion())!.id;
    expect(await code(createVersionFrom(from, "V1", { ...adminActor, role: "validator" }))).toBe("peran_tidak_diizinkan");
    expect(await code(createVersionFrom(from, " ", adminActor))).toBe("label_wajib");
    await createVersionFrom(from, "V1", adminActor);
    expect(await code(createVersionFrom(from, "V1", adminActor))).toBe("label_sudah_ada");
  });

  it("edits a draft version, logs old and new values, and locks it on activation", async () => {
    await ensureReferenceSeeded();
    const oldActive = (await getActiveVersion())!;
    const id = await createVersionFrom(oldActive.id, "Versi uji", adminActor);
    const draft = (await db().refVersi.get(id))!;
    const data = structuredClone(draft.data);
    data.hargaSatuan[0].hargaPerM2 = 2_500_000;
    data.hargaSatuan[0].status = "tervalidasi";
    await saveVersion(id, { label: "Versi uji", sumber: "Surat DPKP (contoh)", catatan: "", status: "tervalidasi", data }, adminActor);
    const log = (await db().audit.where("recordId").equals(id).toArray()).filter((a) => a.aksi === "UPDATE");
    expect(log).toHaveLength(1);
    expect(log[0].userNama).toBe(admin.nama);
    expect(JSON.stringify(log[0].nilaiBaru)).toContain("2500000");
    expect(JSON.stringify(log[0].nilaiLama)).toContain("2000000");

    expect(await activateVersion(id, adminActor)).toEqual([]);
    expect((await getActiveVersion())!.id).toBe(id);
    expect((await db().refVersi.get(oldActive.id))!.aktif).toBe(false);
    expect(await code(saveVersion(id, { label: "x", sumber: "", catatan: "", status: "perlu_divalidasi", data }, adminActor))).toBe("versi_terkunci");
    expect(await code(deleteVersion(id, adminActor))).toBe("versi_terkunci");
  });

  it("refuses to activate an invalid version and reports why", async () => {
    await ensureReferenceSeeded();
    const id = await createVersionFrom((await getActiveVersion())!.id, "Rusak", adminActor);
    const draft = (await db().refVersi.get(id))!;
    const data = structuredClone(draft.data);
    data.kerusakan[0].min = 9000;
    await saveVersion(id, { label: "Rusak", sumber: "", catatan: "", status: "perlu_divalidasi", data }, adminActor);
    const errors = await activateVersion(id, adminActor);
    expect(errors.length).toBeGreaterThan(0);
    expect((await getActiveVersion())!.id).not.toBe(id);
  });

  it("keeps old records tied to the version they were assessed with", async () => {
    const id = await readyDraft();
    const base = (await getActiveVersion())!;
    await ajukan(id, base.data, petugas);
    const v2 = await createVersionFrom(base.id, "V2", adminActor);
    const draft = (await db().refVersi.get(v2))!;
    const data = structuredClone(draft.data);
    data.hargaSatuan[0].hargaPerM2 = 9_999_000;
    await saveVersion(v2, { label: "V2", sumber: "", catatan: "", status: "perlu_divalidasi", data }, adminActor);
    await activateVersion(v2, adminActor);
    const ref = await referenceFor(await get(id));
    expect(ref.versi.id).toBe(base.id);
    expect(ref.hargaSatuan[0].hargaPerM2).toBe(2_000_000);
  });
});

describe("legacy records", () => {
  it("fills fields that older saved records do not have", async () => {
    const { normalizeKejadian } = await import("./local");
    const old = { id: "x", komponen: [{ id: "c", kategori: "bangunan" }] } as unknown as KejadianLocal;
    const n = normalizeKejadian(old);
    expect(n.komponen[0]).toMatchObject({ nilaiFinal: null, alasanRevisi: "", validatorId: null, tanggalValidasi: null });
    expect(n).toMatchObject({ syncState: "lokal", remoteStamp: null, dibuatOleh: null, catatanPengembalian: null });
  });
});

describe("value before the incident and indirect losses at submission", () => {
  it("freezes value before and manual percentages in the snapshot and caches the derived asset saved", async () => {
    const id = await readyDraft({
      catatanTidakLangsung: "Usaha berhenti beroperasi dua minggu.",
      komponen: [building({ tingkat: "ringan", persenManualBp: 2000 })],
    });
    await ajukan(id, REF, petugas);
    const k = await get(id);
    const snap = k.snapshot!.komponen[0];
    expect(snap).toMatchObject({ nilaiSebelum: 170_000_000, nilaiSebelumManual: false, nilaiAwal: 34_000_000, nilaiMin: 17_000_000, nilaiMax: 42_500_000 });
    // Asset saved (middle) = value before - loss = 170 juta - 34 juta, cached on the incident.
    expect(k.nilaiAsetDiselamatkan).toBe(136_000_000);
    expect(k.komponen[0].persenManualBp).toBe(2000);
    expect(k.catatanTidakLangsung).toBe("Usaha berhenti beroperasi dua minggu.");
  });

  it("records a manual value before in the snapshot and in the audit trail", async () => {
    const id = await readyDraft();
    const k = await get(id);
    await saveKejadian({ ...k, komponen: [{ ...k.komponen[0], nilaiSebelumManual: 180_000_000 }] }, petugas);
    expect(await audits(id)).toHaveLength(0);
    await ajukan(id, REF, petugas);
    expect((await audits(id)).at(-1)!.nilaiBaru).toHaveProperty("snapshot");
    expect((await get(id)).snapshot!.komponen[0]).toMatchObject({ nilaiSebelum: 180_000_000, nilaiSebelumManual: true });
  });

  it("refuses to submit when the loss exceeds the value before the incident", async () => {
    const id = await readyDraft({ komponen: [building({ nilaiSebelumManual: 50_000_000 })] });
    expect(await code(ajukan(id, REF, petugas))).toBe("belum_lengkap");
  });

  it("refuses to submit a manual percentage outside the chosen band", async () => {
    const id = await readyDraft({ komponen: [building({ tingkat: "ringan", persenManualBp: 4000 })] });
    expect(await code(ajukan(id, REF, petugas))).toBe("belum_lengkap");
  });

  it("does not void a validation when only the value before changes (the loss is unchanged)", async () => {
    const id = await readyDraft();
    await ajukan(id, REF, petugas);
    const awal = (await get(id)).snapshot!.komponen[0].nilaiAwal!;
    await tetapkanNilaiFinal(id, "b1", awal, "", validator);
    await kembalikan(id, "Mohon lampirkan dokumen", validator);
    const k = await get(id);
    await saveKejadian({ ...k, komponen: [{ ...k.komponen[0], nilaiSebelumManual: 175_000_000 }] }, petugas);
    await ajukan(id, REF, petugas);
    expect((await get(id)).komponen[0].nilaiFinal).toBe(awal);
  });
});

describe("older saved records", () => {
  it("get the new fields with safe defaults and keep working with an old damage level", async () => {
    const { normalizeKejadian } = await import("./local");
    const old = {
      id: "x", komponen: [{ id: "c", kategori: "bangunan", tingkat: "sedang", items: [{ id: "i", nama: "a", tingkat: "hangus_total" }] }],
    } as unknown as KejadianLocal;
    const n = normalizeKejadian(old);
    expect(n.catatanTidakLangsung).toBe("");
    expect(n.komponen[0]).toMatchObject({ persenManualBp: null, nilaiSebelumManual: null, tingkat: "sedang" });
    expect(n.komponen[0].items[0]).toMatchObject({ persenManualBp: null, tingkat: "hangus_total" });
  });
});
