import { describe, expect, it } from "vitest";
import { describeForOfficer, extractJson, parsePhotoDescription, type PhotoDescription } from "./description";
import { describePhoto, readAiConfig } from "./provider";

const good = '{"temuan":["atap berlubang"],"atap":1,"dinding":2,"bukaan":0,"struktur":0,"jelaga":1,"terlihat":2,"cakupan":"seluruh"}';

describe("parsePhotoDescription", () => {
  it("parses plain JSON and fenced JSON", () => {
    expect(parsePhotoDescription(good).ok).toBe(true);
    expect(parsePhotoDescription("Berikut:\n```json\n" + good + "\n```").ok).toBe(true);
  });

  it("rejects replies that are not JSON or out of range", () => {
    expect(parsePhotoDescription("maaf, tidak bisa").ok).toBe(false);
    expect(parsePhotoDescription('{"atap":5}').ok).toBe(false);
  });

  it("fills missing fields with safe defaults", () => {
    const r = parsePhotoDescription('{"atap":1}');
    expect(r.ok && r.value.terlihat).toBe(0);
  });

  it("extractJson throws when there is no object", () => {
    expect(() => extractJson("tidak ada")).toThrow();
  });
});

describe("describeForOfficer", () => {
  const base: PhotoDescription = { temuan: [], atap: 0, dinding: 0, bukaan: 0, struktur: 0, jelaga: 0, terlihat: 2, cakupan: "seluruh" };

  it("does not judge a photo without a building", () => {
    expect(describeForOfficer({ ...base, terlihat: 0 }).kind).toBe("tidak_dinilai");
  });

  it("never says 'no damage' for an intact-looking photo; it says nothing was visible here", () => {
    const r = describeForOfficer(base);
    expect(r.kind === "terbaca" && r.caution).toMatch(/tidak terlihat kerusakan/);
    expect(JSON.stringify(r)).not.toMatch(/tidak ada kerusakan/i);
  });

  it("suggests more photos when only part of the building is shown", () => {
    const r = describeForOfficer({ ...base, dinding: 1, cakupan: "detail" });
    expect(r.kind === "terbaca" && r.caution).toMatch(/foto sisi lain/);
  });

  it("never exposes a damage level or a monetary value", () => {
    const text = JSON.stringify(describeForOfficer({ ...base, atap: 2, struktur: 2 }));
    expect(text).not.toMatch(/Rp|%|persen|tingkat/i);
  });
});

describe("readAiConfig", () => {
  it("returns null without key or model", () => {
    expect(readAiConfig({})).toBeNull();
    expect(readAiConfig({ AI_API_KEY: "k" })).toBeNull();
  });
  it("defaults the base URL and trims trailing slashes", () => {
    expect(readAiConfig({ AI_API_KEY: "k", AI_MODEL: "m" })?.baseUrl).toBe("https://api.deepseek.com");
    expect(readAiConfig({ AI_API_KEY: "k", AI_MODEL: "m", AI_BASE_URL: "https://x.test/v1/" })?.baseUrl).toBe("https://x.test/v1");
  });
});

describe("describePhoto", () => {
  const cfg = { baseUrl: "https://x.test", apiKey: "k", model: "m" };
  const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("reports unconfigured instead of throwing", async () => {
    expect(await describePhoto("abc", null)).toEqual({ ok: false, reason: "tidak_dikonfigurasi" });
  });

  it("returns the parsed description with model and prompt version", async () => {
    const r = await describePhoto("abc", cfg, { fetchImpl: reply({ choices: [{ message: { content: good } }] }) });
    expect(r.ok && r.model).toBe("m");
    expect(r.ok && r.promptVersion).toBe("desc-v1");
  });

  it("maps refusals, server errors, unreadable replies and network failures", async () => {
    expect(await describePhoto("a", cfg, { fetchImpl: reply({ choices: [{ finish_reason: "content_filter", message: { content: "" } }] }) })).toEqual({ ok: false, reason: "ditolak" });
    expect(await describePhoto("a", cfg, { fetchImpl: reply({}, 500) })).toEqual({ ok: false, reason: "gagal" });
    expect(await describePhoto("a", cfg, { fetchImpl: reply({ choices: [{ message: { content: "halo" } }] }) })).toEqual({ ok: false, reason: "tidak_terbaca" });
    const boom = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
    expect(await describePhoto("a", cfg, { fetchImpl: boom })).toEqual({ ok: false, reason: "gagal" });
  });
});
