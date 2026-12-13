import { describe, expect, it, vi } from "vitest";
import { handleIsian, NOTE_MAX, todayJakarta, type IsianDeps } from "./isian-handler";
import { suggestIsian, type AiConfig } from "./provider";
import { authenticateBearer, type AuthDeps } from "./request-auth";

const CONFIG: AiConfig = { baseUrl: "https://ai.test", apiKey: "k", model: "m" };
const NOTE = "Kebakaran dapur rumah di Jl. Gubeng 12 sekitar jam 22.40, dugaan korsleting, hubungi 0812-3456-7890.";
const req = (body: unknown, auth = "Bearer tok") =>
  new Request("http://localhost/api/ai/isian", { method: "POST", headers: { authorization: auth, "content-type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });

function deps(over: Partial<IsianDeps> = {}): IsianDeps {
  return {
    authenticate: async () => ({ ok: true, userId: "u1", role: "petugas" }),
    config: CONFIG,
    suggest: vi.fn(async () => ({ ok: true as const, saran: { jam: "22:40" }, model: "m", promptVersion: "isian-v1" })),
    now: () => new Date("2026-12-13T16:30:00Z"),
    ...over,
  };
}

describe("handleIsian", () => {
  it("answers with suggestions, and never echoes the note back", async () => {
    const res = await handleIsian(req({ teks: NOTE }), deps());
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ saran: { jam: "22:40" }, model: "m", promptVersi: "isian-v1", disamarkan: 1 });
    expect(text).not.toContain("Gubeng");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("masks personal data before the note reaches the provider, and passes Jakarta's date", async () => {
    const d = deps();
    await handleIsian(req({ teks: NOTE }), d);
    const [sent, today] = (d.suggest as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(sent).not.toContain("0812");
    expect(sent).toContain("[disamarkan]");
    expect(today).toBe("2026-12-13"); // 16:30 UTC is already 23:30 on the 13th in Surabaya
    expect(todayJakarta(new Date("2026-12-13T18:00:00Z"))).toBe("2026-12-14");
  });

  it("refuses without a valid sign-in or role, before looking at the note", async () => {
    const d1 = deps({ authenticate: async () => ({ ok: false, status: 401 }) });
    const d2 = deps({ authenticate: async () => ({ ok: false, status: 403 }) });
    expect((await handleIsian(req({ teks: NOTE }), d1)).status).toBe(401);
    expect((await handleIsian(req({ teks: NOTE }), d2)).status).toBe(403);
    expect(d1.suggest).not.toHaveBeenCalled();
  });

  it("is disabled while no AI key is configured", async () => {
    expect((await handleIsian(req({ teks: NOTE }), deps({ config: null }))).status).toBe(503);
  });

  it("rejects a missing, non-text, too short or too long note", async () => {
    for (const body of [{}, { teks: 5 }, { teks: "pendek" }, { teks: "x".repeat(NOTE_MAX + 1) }, "bukan json"]) {
      expect((await handleIsian(req(body), deps())).status).toBe(400);
    }
    expect((await handleIsian(req("x".repeat(NOTE_MAX * 5)), deps())).status).toBe(413);
  });

  it("maps provider failures to a status without leaking details", async () => {
    const fail = (reason: "ditolak" | "gagal" | "tidak_terbaca" | "tidak_dikonfigurasi") =>
      deps({ suggest: async () => ({ ok: false, reason }) });
    expect((await handleIsian(req({ teks: NOTE }), fail("ditolak"))).status).toBe(422);
    expect((await handleIsian(req({ teks: NOTE }), fail("gagal"))).status).toBe(502);
    expect((await handleIsian(req({ teks: NOTE }), fail("tidak_terbaca"))).status).toBe(502);
    expect((await handleIsian(req({ teks: NOTE }), fail("tidak_dikonfigurasi"))).status).toBe(503);
  });
});

describe("authenticateBearer", () => {
  const fake = (user: { id: string } | null, profile: { role: string; dinonaktifkan_pada: string | null } | null): AuthDeps => ({
    getUser: async () => user,
    getProfile: async () => profile,
  });
  const r = (h?: string) => new Request("http://x", { headers: h ? { authorization: h } : {} });
  const ALLOWED = ["petugas", "admin"] as const;

  it("accepts an allowed role and returns who it is", async () => {
    expect(await authenticateBearer(r("Bearer t"), fake({ id: "u1" }, { role: "petugas", dinonaktifkan_pada: null }), ALLOWED)).toEqual({ ok: true, userId: "u1", role: "petugas" });
  });

  it("answers 401 for a missing, malformed or unverifiable token", async () => {
    expect(await authenticateBearer(r(), fake({ id: "u1" }, null), ALLOWED)).toEqual({ ok: false, status: 401 });
    expect(await authenticateBearer(r("Basic abc"), fake({ id: "u1" }, null), ALLOWED)).toEqual({ ok: false, status: 401 });
    expect(await authenticateBearer(r("Bearer t"), fake(null, null), ALLOWED)).toEqual({ ok: false, status: 401 });
    const throwing: AuthDeps = { getUser: async () => { throw new Error("x"); }, getProfile: async () => null };
    expect(await authenticateBearer(r("Bearer t"), throwing, ALLOWED)).toEqual({ ok: false, status: 401 });
  });

  it("answers 403 for a role that may not use it, a deactivated account, or no profile", async () => {
    expect(await authenticateBearer(r("Bearer t"), fake({ id: "u" }, { role: "pimpinan", dinonaktifkan_pada: null }), ALLOWED)).toEqual({ ok: false, status: 403 });
    expect(await authenticateBearer(r("Bearer t"), fake({ id: "u" }, { role: "petugas", dinonaktifkan_pada: "2026-12-01" }), ALLOWED)).toEqual({ ok: false, status: 403 });
    expect(await authenticateBearer(r("Bearer t"), fake({ id: "u" }, null), ALLOWED)).toEqual({ ok: false, status: 403 });
  });
});

describe("suggestIsian", () => {
  const reply = (content: string, status = 200) =>
    (async () => new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }] }), { status })) as unknown as typeof fetch;

  it("returns the parsed suggestion and sends the note inside the prompt", async () => {
    const f = vi.fn(reply('{"jam":"22:40"}'));
    const r = await suggestIsian("catatan uji", "2026-12-13", CONFIG, { fetchImpl: f as unknown as typeof fetch });
    expect(r).toEqual({ ok: true, saran: { jam: "22:40" }, model: "m", promptVersion: "isian-v1" });
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.messages[0].content).toContain("catatan uji");
    expect(body.messages[0].content).toContain("2026-12-13");
  });

  it("reports not configured, refused, unreadable and failed distinctly", async () => {
    expect(await suggestIsian("x", "2026-12-13", null)).toEqual({ ok: false, reason: "tidak_dikonfigurasi" });
    expect(await suggestIsian("x", "2026-12-13", CONFIG, { fetchImpl: reply("{}", 400) })).toEqual({ ok: false, reason: "ditolak" });
    expect(await suggestIsian("x", "2026-12-13", CONFIG, { fetchImpl: reply("bukan json") })).toEqual({ ok: false, reason: "tidak_terbaca" });
    expect(await suggestIsian("x", "2026-12-13", CONFIG, { fetchImpl: reply("{}", 500) })).toEqual({ ok: false, reason: "gagal" });
    const boom = (async () => { throw new Error("net"); }) as unknown as typeof fetch;
    expect(await suggestIsian("x", "2026-12-13", CONFIG, { fetchImpl: boom })).toEqual({ ok: false, reason: "gagal" });
  });
});
