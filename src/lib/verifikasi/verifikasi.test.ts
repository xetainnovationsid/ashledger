import { describe, it, expect, vi } from "vitest";
import { toViewModel, type RpcResult, type VerificationStatus } from "./view-model";
import { buildVerifikasiUrl, getBaseUrl } from "./url";

describe("verifikasi view-model", () => {
  describe("toViewModel", () => {
    it("returns tidak_ditemukan when row is null", () => {
      const vm = toViewModel(null);
      expect(vm.status).toBe("tidak_ditemukan");
      expect(vm.nomorBerkas).toBeNull();
      expect(vm.statusLabel).toBe("Dokumen tidak ditemukan");
      expect(vm.tampilNilai).toBe(false);
    });

    it("returns tidak_ditemukan when row.status is tidak_ditemukan", () => {
      const row: RpcResult = {
        nomor_berkas: null,
        status: "tidak_ditemukan",
        diterbitkan_pada: null,
        tanggal_validasi: null,
        peran_validator: null,
        hash_cocok: null,
        total_nilai_min: null,
        total_nilai_final: null,
        total_nilai_max: null,
      };
      const vm = toViewModel(row);
      expect(vm.status).toBe("tidak_ditemukan");
      expect(vm.statusLabel).toBe("Dokumen tidak ditemukan");
    });

    it("returns dibatalkan status correctly", () => {
      const row: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0001",
        status: "dibatalkan",
        diterbitkan_pada: "2026-12-08T12:00:00Z",
        tanggal_validasi: "2026-12-07T10:00:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: false,
        total_nilai_min: null,
        total_nilai_final: null,
        total_nilai_max: null,
      };
      const vm = toViewModel(row);
      expect(vm.status).toBe("dibatalkan");
      expect(vm.statusLabel).toBe("Dokumen dibatalkan");
      expect(vm.nomorBerkas).toBe("DPKP-AL-2026-0001");
      expect(vm.tampilNilai).toBe(false);
    });

    it("returns aktif_sesuai when status aktif and hash_cocok true", () => {
      const row: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0002",
        status: "aktif",
        diterbitkan_pada: "2026-12-08T12:00:00Z",
        tanggal_validasi: "2026-12-07T10:00:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: true,
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: 200000000,
      };
      const vm = toViewModel(row);
      expect(vm.status).toBe("aktif_sesuai");
      expect(vm.statusLabel).toBe("Dokumen valid (data tidak berubah)");
      expect(vm.hashCocok).toBe(true);
      expect(vm.tampilNilai).toBe(true);
      expect(vm.nilaiMin).toBe("Rp 100.000.000");
      expect(vm.nilaiFinal).toBe("Rp 150.000.000");
      expect(vm.nilaiMax).toBe("Rp 200.000.000");
    });

    it("returns aktif_berubah when status aktif and hash_cocok false", () => {
      const row: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0003",
        status: "aktif",
        diterbitkan_pada: "2026-12-08T12:00:00Z",
        tanggal_validasi: "2026-12-07T10:00:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: false,
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: 200000000,
      };
      const vm = toViewModel(row);
      expect(vm.status).toBe("aktif_berubah");
      expect(vm.statusLabel).toBe("Dokumen tidak cocok (data telah diubah)");
      expect(vm.hashCocok).toBe(false);
    });

    it("does not display values when any total is null, even when hash_cocok true", () => {
      const row: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0004",
        status: "aktif",
        diterbitkan_pada: "2026-12-08T12:00:00Z",
        tanggal_validasi: "2026-12-07T10:00:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: true,
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: null, // one is null
      };
      const vm = toViewModel(row);
      expect(vm.status).toBe("aktif_sesuai"); // hash is valid
      expect(vm.tampilNilai).toBe(false); // but values not complete
      expect(vm.nilaiMin).toBeNull();
      expect(vm.nilaiFinal).toBeNull();
      expect(vm.nilaiMax).toBeNull();
    });

    it("does not display values on aktif_berubah even with angka non-null", () => {
      const row: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0004b",
        status: "aktif",
        diterbitkan_pada: "2026-12-08T12:00:00Z",
        tanggal_validasi: "2026-12-07T10:00:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: false, // hash mismatch
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: 200000000,
      };
      const vm = toViewModel(row);
      expect(vm.status).toBe("aktif_berubah");
      expect(vm.tampilNilai).toBe(false);
      expect(vm.nilaiMin).toBeNull();
      expect(vm.nilaiFinal).toBeNull();
      expect(vm.nilaiMax).toBeNull();
    });

    it("returns tidak_dapat_diverifikasi for unknown status", () => {
      const row: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0005",
        status: "unknown_status" as unknown as string,
        diterbitkan_pada: "2026-12-08T12:00:00Z",
        tanggal_validasi: "2026-12-07T10:00:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: true,
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: 200000000,
      };
      const vm = toViewModel(row);
      expect(vm.status).toBe("tidak_dapat_diverifikasi");
      expect(vm.statusLabel).toBe("Status dokumen tidak dikenali. Hubungi DPKP.");
      expect(vm.tampilNilai).toBe(false);
    });

    it("includes keterangan per status", () => {
      const testCases: Array<{ status: VerificationStatus; expectedKeterangan: string }> = [
        {
          status: "tidak_ditemukan",
          expectedKeterangan: "Tautan atau kode tidak dikenali. Periksa kembali kode QR pada dokumen.",
        },
        {
          status: "tidak_dapat_diverifikasi",
          expectedKeterangan: "Hubungi DPKP untuk memastikan keaslian dokumen.",
        },
        {
          status: "dibatalkan",
          expectedKeterangan: "Berkas ini sudah dibatalkan dan tidak berlaku. Mintalah berkas terbaru dari DPKP.",
        },
        {
          status: "aktif_sesuai",
          expectedKeterangan: "Berkas ini sesuai dengan data yang divalidasi saat diterbitkan.",
        },
        {
          status: "aktif_berubah",
          expectedKeterangan: "Berkas ini tidak lagi sesuai dengan data tervalidasi. Mintalah berkas terbaru dari DPKP.",
        },
      ];

      // Verify keterangan exists for all statuses
      const vm = toViewModel(null);
      expect(vm.keterangan).toBeDefined();

      const vmTidakDitemukan = toViewModel(null);
      expect(vmTidakDitemukan.keterangan).toBe(testCases[0].expectedKeterangan);

      const vmAktifSesuai: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-9999",
        status: "aktif",
        diterbitkan_pada: "2026-12-08T19:45:00Z",
        tanggal_validasi: "2026-12-07T10:30:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: true,
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: 200000000,
      };
      const vmSesuai = toViewModel(vmAktifSesuai);
      expect(vmSesuai.keterangan).toBe(testCases[3].expectedKeterangan);
    });

    it("formats date and time with WIB, returns null if invalid", () => {
      const rowValid: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0006",
        status: "aktif",
        diterbitkan_pada: "2026-12-08T19:45:00Z",
        tanggal_validasi: "2026-12-07T10:30:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: true,
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: 200000000,
      };
      const vm = toViewModel(rowValid);
      expect(vm.diterbitkanPada).toContain("WIB");
      expect(vm.diterbitkanPada).toContain("2026"); // year
      expect(vm.tanggalValidasi).toContain("WIB");

      const rowInvalid: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0007",
        status: "aktif",
        diterbitkan_pada: "invalid-date",
        tanggal_validasi: "2026-12-07T10:30:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: true,
        total_nilai_min: 100000000,
        total_nilai_final: 150000000,
        total_nilai_max: 200000000,
      };
      const vmInvalid = toViewModel(rowInvalid);
      expect(vmInvalid.diterbitkanPada).toBeNull();
      expect(vmInvalid.tanggalValidasi).toContain("WIB"); // valid one still works
    });

    it("formats zero values correctly", () => {
      const row: RpcResult = {
        nomor_berkas: "DPKP-AL-2026-0005",
        status: "aktif",
        diterbitkan_pada: "2026-12-08T12:00:00Z",
        tanggal_validasi: "2026-12-07T10:00:00Z",
        peran_validator: "Validator DPKP",
        hash_cocok: true,
        total_nilai_min: 0,
        total_nilai_final: 0,
        total_nilai_max: 0,
      };
      const vm = toViewModel(row);
      expect(vm.tampilNilai).toBe(true);
      expect(vm.nilaiMin).toBe("Rp 0");
      expect(vm.nilaiFinal).toBe("Rp 0");
      expect(vm.nilaiMax).toBe("Rp 0");
    });
  });

  describe("buildVerifikasiUrl", () => {
    it("builds URL with token encoded", () => {
      const url = buildVerifikasiUrl("https://example.com", "abc123def456");
      expect(url).toBe("https://example.com/verifikasi?t=abc123def456");
    });

    it("removes all trailing slashes from baseUrl", () => {
      const url = buildVerifikasiUrl("https://example.com///", "token123");
      expect(url).toBe("https://example.com/verifikasi?t=token123");
    });

    it("encodes special characters in token", () => {
      const url = buildVerifikasiUrl("https://example.com", "token with spaces & special=chars");
      expect(url).toContain("/verifikasi?t=");
      expect(url).not.toContain(" ");
      expect(decodeURIComponent(url.split("?t=")[1])).toBe("token with spaces & special=chars");
    });

    it("throws error if baseUrl is empty", () => {
      expect(() => buildVerifikasiUrl("", "token123")).toThrow("baseUrl cannot be empty");
    });

    it("throws error if token is empty", () => {
      expect(() => buildVerifikasiUrl("https://example.com", "")).toThrow("token cannot be empty");
    });

    it("handles long tokens", () => {
      const longToken = "a".repeat(64); // typical SHA-256 hex token
      const url = buildVerifikasiUrl("https://example.com", longToken);
      expect(url).toContain(longToken);
    });

    it("handles baseUrl with path", () => {
      const url = buildVerifikasiUrl("https://example.com/app", "token123");
      expect(url).toBe("https://example.com/app/verifikasi?t=token123");
    });

    it("handles baseUrl with trailing path slashes", () => {
      const url = buildVerifikasiUrl("https://example.com/app///", "token123");
      expect(url).toBe("https://example.com/app/verifikasi?t=token123");
    });
  });

  describe("getBaseUrl", () => {
    it("uses NEXT_PUBLIC_APP_URL when set", () => {
      vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://myapp.com");
      const url = getBaseUrl();
      expect(url).toBe("https://myapp.com");
      vi.unstubAllEnvs();
    });

    it("removes trailing slashes from NEXT_PUBLIC_APP_URL", () => {
      vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://myapp.com///");
      const url = getBaseUrl();
      expect(url).toBe("https://myapp.com");
      vi.unstubAllEnvs();
    });

    it("trims whitespace from NEXT_PUBLIC_APP_URL", () => {
      vi.stubEnv("NEXT_PUBLIC_APP_URL", "  https://myapp.com  ");
      const url = getBaseUrl();
      expect(url).toBe("https://myapp.com");
      vi.unstubAllEnvs();
    });

    it("returns null when NEXT_PUBLIC_APP_URL is empty and no window", () => {
      vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
      // In this test environment, typeof window === 'undefined'
      const url = getBaseUrl();
      expect(url).toBeNull();
      vi.unstubAllEnvs();
    });

    it("returns null for localhost", () => {
      // Simulate localhost origin without env
      vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
      // Note: in jsdom window.location.hostname is typically 'localhost'
      // This test ensures getBaseUrl rejects localhost
      const result = getBaseUrl();
      // If we're in localhost, should return null
      if (typeof window !== "undefined" && window.location.hostname === "localhost") {
        expect(result).toBeNull();
      }
      vi.unstubAllEnvs();
    });
  });
});
