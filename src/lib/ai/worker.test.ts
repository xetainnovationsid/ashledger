import { describe, expect, it } from "vitest";
import type { DescribeResult } from "./provider";
import { backoffMinutes, MAX_ATTEMPTS, processBatch, type AiJobRow, type JobUpdate, type WorkerDeps } from "./worker";

const NOW = new Date("2026-12-13T10:00:00Z");
const VALUE = { temuan: [], atap: 0, dinding: 0, bukaan: 0, struktur: 0, jelaga: 0, terlihat: 2, cakupan: "seluruh" as const };
const OK: DescribeResult = { ok: true, value: VALUE, model: "m", promptVersion: "desc-v1" };

const job = (id: string, percobaan = 1): AiJobRow => ({ id, foto_id: `f-${id}`, kejadian_id: "k", percobaan });

function harness(jobs: AiJobRow[], over: Partial<WorkerDeps> = {}) {
  const finished: Record<string, JobUpdate> = {};
  const saved: string[] = [];
  const deps: WorkerDeps = {
    claim: async () => jobs,
    loadPhoto: async () => new Uint8Array([1]),
    prepare: async () => "b64",
    describe: async () => OK,
    saveSuggestion: async (j) => void saved.push(j.id),
    finish: async (j, u) => void (finished[j.id] = u),
    now: () => NOW,
    ...over,
  };
  return { deps, finished, saved };
}

describe("processBatch", () => {
  it("saves the suggestion and marks the job done", async () => {
    const h = harness([job("a")]);
    const s = await processBatch(h.deps);
    expect(s).toEqual({ diambil: 1, selesai: 1, dilewati: 0, diulang: 0, gagal: 0 });
    expect(h.saved).toEqual(["a"]);
    expect(h.finished.a).toEqual({ status: "selesai" });
  });

  it("skips when AI is not configured, instead of retrying forever", async () => {
    const h = harness([job("a")], { describe: async () => ({ ok: false, reason: "tidak_dikonfigurasi" }) });
    await processBatch(h.deps);
    expect(h.finished.a).toMatchObject({ status: "dilewati" });
    expect(h.saved).toHaveLength(0);
  });

  it("skips a refused photo and an unreadable image: retrying would not change them", async () => {
    const refused = harness([job("a")], { describe: async () => ({ ok: false, reason: "ditolak" }) });
    await processBatch(refused.deps);
    expect(refused.finished.a).toMatchObject({ status: "dilewati" });

    const broken = harness([job("b")], { prepare: async () => { throw new Error("bad image"); } });
    await processBatch(broken.deps);
    expect(broken.finished.b).toMatchObject({ status: "dilewati", alasan: "foto tidak dapat dibaca" });
  });

  it("retries provider failures with a growing delay", async () => {
    const down: Partial<WorkerDeps> = { describe: async () => ({ ok: false, reason: "gagal" }) };
    for (const attempt of [1, 2]) {
      const h = harness([job("a", attempt)], down);
      await processBatch(h.deps);
      const u = h.finished.a;
      expect(u.status).toBe("menunggu");
      if (u.status === "menunggu") expect(u.dijadwalkanPada.getTime()).toBe(NOW.getTime() + backoffMinutes(attempt) * 60_000);
    }
    expect(backoffMinutes(1)).toBeLessThan(backoffMinutes(2));
  });

  it("gives up after the last attempt and says why", async () => {
    const h = harness([job("a", MAX_ATTEMPTS)], { describe: async () => ({ ok: false, reason: "gagal" }) });
    const s = await processBatch(h.deps);
    expect(s.gagal).toBe(1);
    expect(h.finished.a).toMatchObject({ status: "gagal" });
  });

  it("retries a photo that is not in storage yet, and an unreadable reply", async () => {
    const missing = harness([job("a")], { loadPhoto: async () => null });
    await processBatch(missing.deps);
    expect(missing.finished.a.status).toBe("menunggu");
    const garbled = harness([job("b")], { describe: async () => ({ ok: false, reason: "tidak_terbaca" }) });
    await processBatch(garbled.deps);
    expect(garbled.finished.b.status).toBe("menunggu");
  });

  it("one failing job does not stop the others", async () => {
    const h = harness([job("a"), job("b"), job("c")], {
      loadPhoto: async (j) => {
        if (j.id === "b") throw new Error("storage down");
        return new Uint8Array([1]);
      },
    });
    const s = await processBatch(h.deps);
    expect(s).toMatchObject({ diambil: 3, selesai: 2, diulang: 1 });
    expect(h.finished.b.status).toBe("menunggu");
  });

  it("a failed save is retried, not reported as done", async () => {
    const h = harness([job("a")], { saveSuggestion: async () => { throw new Error("db"); } });
    await processBatch(h.deps);
    expect(h.finished.a.status).toBe("menunggu");
  });

  it("survives a failed status write: the claim function retakes stuck jobs later", async () => {
    const h = harness([job("a"), job("b")], {
      finish: async (j) => {
        if (j.id === "a") throw new Error("db down");
      },
    });
    const s = await processBatch(h.deps);
    expect(s.diambil).toBe(2);
    expect(s.selesai).toBe(1);
  });

  it("does nothing when there is nothing to claim", async () => {
    const s = await processBatch(harness([]).deps);
    expect(s).toEqual({ diambil: 0, selesai: 0, dilewati: 0, diulang: 0, gagal: 0 });
  });
});
