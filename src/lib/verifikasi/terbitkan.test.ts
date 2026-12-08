import { describe, expect, it, vi } from "vitest";
import { terbitkanBerkas, type RpcClient } from "./terbitkan";

describe("terbitkanBerkas", () => {
  describe("success cases", () => {
    it("returns token and nomor on successful RPC", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: [
            {
              nomor_berkas: "DPKP-AL-2026-0001",
              token: "a".repeat(64),
            },
          ],
          error: null,
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-123");
      expect(hasil.ok).toBe(true);
      if (hasil.ok) {
        expect(hasil.nomor).toBe("DPKP-AL-2026-0001");
        expect(hasil.token).toBe("a".repeat(64));
      }
      expect(fakeClient.rpc).toHaveBeenCalledWith("terbitkan_berkas", { p_kejadian_id: "evt-123" });
    });

    it("handles data as object (not array)", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: {
            nomor_berkas: "DPKP-AL-2026-0002",
            token: "b".repeat(64),
          },
          error: null,
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-456");
      expect(hasil.ok).toBe(true);
      if (hasil.ok) {
        expect(hasil.nomor).toBe("DPKP-AL-2026-0002");
      }
    });
  });

  describe("RPC error messages (from RAISE EXCEPTION)", () => {
    const testCases = [
      { code: "peran_tidak_diizinkan", label: "permission denied" },
      { code: "kejadian_tidak_ditemukan", label: "incident not found" },
      { code: "kejadian_belum_tervalidasi", label: "incident not validated" },
      { code: "kejadian_tanpa_komponen", label: "no components" },
      { code: "komponen_belum_final", label: "component not final" },
      { code: "hash_gagal", label: "hash failed" },
    ];

    for (const tc of testCases) {
      it(`returns friendly message for ${tc.label}`, async () => {
        const fakeClient: RpcClient = {
          rpc: vi.fn().mockResolvedValue({
            data: null,
            error: { message: tc.code },
          }),
        };
        const hasil = await terbitkanBerkas(fakeClient, "evt-999");
        expect(hasil.ok).toBe(false);
        if (!hasil.ok) {
          expect(hasil.pesan).toBeTruthy();
          expect(hasil.pesan).not.toContain(tc.code);
        }
      });
    }
  });

  describe("error handling", () => {
    it("returns friendly message on JWT/permission error", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { code: "42501", message: "JWT expired" },
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-jwt");
      expect(hasil.ok).toBe(false);
      if (!hasil.ok) {
        expect(hasil.pesan).not.toContain("42501");
        expect(hasil.pesan).not.toContain("JWT");
      }
    });

    it("returns friendly message on network error", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "failed to fetch" },
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-net");
      expect(hasil.ok).toBe(false);
      if (!hasil.ok) {
        expect(hasil.pesan).not.toContain("failed to fetch");
      }
    });

    it("throws when RPC call itself throws", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockRejectedValue(new Error("connection lost")),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-throw");
      expect(hasil.ok).toBe(false);
      if (!hasil.ok) {
        expect(hasil.pesan).not.toContain("connection lost");
      }
    });

    it("rejects data that is null", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-null");
      expect(hasil.ok).toBe(false);
    });

    it("rejects empty array", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-empty");
      expect(hasil.ok).toBe(false);
    });

    it("rejects token that is not 64-char hex", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: [
            {
              nomor_berkas: "DPKP-AL-2026-0003",
              token: "not-hex", // too short, invalid
            },
          ],
          error: null,
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-token");
      expect(hasil.ok).toBe(false);
    });

    it("rejects nomor that is empty", async () => {
      const fakeClient: RpcClient = {
        rpc: vi.fn().mockResolvedValue({
          data: [
            {
              nomor_berkas: "",
              token: "a".repeat(64),
            },
          ],
          error: null,
        }),
      };
      const hasil = await terbitkanBerkas(fakeClient, "evt-nomor");
      expect(hasil.ok).toBe(false);
    });
  });

  it("calls RPC with correct function name and argument", async () => {
    const fakeClient: RpcClient = {
      rpc: vi.fn().mockResolvedValue({
        data: [{ nomor_berkas: "DPKP-AL-2026-0099", token: "c".repeat(64) }],
        error: null,
      }),
    };
    await terbitkanBerkas(fakeClient, "incident-id-xyz");
    expect(fakeClient.rpc).toHaveBeenCalledWith("terbitkan_berkas", { p_kejadian_id: "incident-id-xyz" });
  });
});
