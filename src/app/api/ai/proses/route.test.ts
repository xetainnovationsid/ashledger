import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "./route";

const req = (auth?: string) =>
  new Request("http://localhost/api/ai/proses", { method: "POST", headers: auth ? { authorization: auth } : {} });

describe("POST /api/ai/proses", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    delete process.env.AI_WORKER_SECRET;
    delete process.env.CRON_SECRET;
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

  it("accepts the scheduler's CRON_SECRET, and still rejects anything else", async () => {
    process.env.CRON_SECRET = "cron-secret-value-16+";
    expect((await POST(req("Bearer cron-secret-value-16+"))).status).toBe(503); // authorized; Supabase is not configured here
    expect((await POST(req("Bearer wrong"))).status).toBe(401);
    expect((await POST(req())).status).toBe(401);
  });

  it("does not treat an empty CRON_SECRET as a valid secret", async () => {
    process.env.CRON_SECRET = "  ";
    expect((await POST(req("Bearer "))).status).toBe(503);
    expect((await POST(req("Bearer   "))).status).toBe(503);
  });

  it("answers GET the same way, with the same secret check", async () => {
    process.env.AI_WORKER_SECRET = "s3cret-value";
    const get = (auth?: string) => new Request("http://localhost/api/ai/proses", { method: "GET", headers: auth ? { authorization: auth } : {} });
    expect((await GET(get())).status).toBe(401);
    expect((await GET(get("Bearer s3cret-value"))).status).toBe(503);
  });

  it("with the right secret but no Supabase configured, reports that instead of crashing", async () => {
    process.env.AI_WORKER_SECRET = "s3cret-value";
    const res = await POST(req("Bearer s3cret-value"));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "supabase_belum_dikonfigurasi" });
  });
});
