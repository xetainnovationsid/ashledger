import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "./route";

const req = (auth?: string) =>
  new Request("http://localhost/api/ai/proses", { method: "POST", headers: auth ? { authorization: auth } : {} });

describe("POST /api/ai/proses", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    delete process.env.AI_WORKER_SECRET;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("is disabled while no secret is configured, even for a request that sends one", async () => {
    expect((await POST(req("Bearer anything"))).status).toBe(503);
  });

  it("rejects a missing or wrong secret", async () => {
    process.env.AI_WORKER_SECRET = "s3cret-value";
    expect((await POST(req())).status).toBe(401);
    expect((await POST(req("Bearer wrong"))).status).toBe(401);
    expect((await POST(req("s3cret-value"))).status).toBe(401);
  });

  it("with the right secret but no Supabase configured, reports that instead of crashing", async () => {
    process.env.AI_WORKER_SECRET = "s3cret-value";
    const res = await POST(req("Bearer s3cret-value"));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "supabase_belum_dikonfigurasi" });
  });
});
