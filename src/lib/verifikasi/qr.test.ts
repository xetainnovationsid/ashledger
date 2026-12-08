import { describe, expect, it } from "vitest";
import { buatQrDataUrl } from "./qr";

describe("buatQrDataUrl", () => {
  it("returns a PNG data URL", async () => {
    const url = "https://example.com/verifikasi?t=abc123";
    const dataUrl = await buatQrDataUrl(url);
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it("generates substantial data (> 500 chars)", async () => {
    const url = "https://example.com/verifikasi?t=abc123";
    const dataUrl = await buatQrDataUrl(url);
    expect(dataUrl.length).toBeGreaterThan(500);
  });

  it("generates different QR for different URLs", async () => {
    const url1 = "https://example.com/verifikasi?t=aaa111";
    const url2 = "https://example.com/verifikasi?t=bbb222";
    const qr1 = await buatQrDataUrl(url1);
    const qr2 = await buatQrDataUrl(url2);
    expect(qr1).not.toBe(qr2);
  });

  it("throws when URL is empty", async () => {
    await expect(buatQrDataUrl("")).rejects.toThrow();
  });

  it("throws when URL is whitespace only", async () => {
    await expect(buatQrDataUrl("   ")).rejects.toThrow();
  });
});
