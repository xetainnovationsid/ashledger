import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runAiWorker } from "@/lib/ai/server";

/**
 * Runs one batch of queued AI photo descriptions. Meant to be called on a schedule or after a sync, never by
 * the app UI. Protected by a shared secret (AI_WORKER_SECRET); without it the endpoint is disabled.
 * The response only carries counts, never photo content or model output.
 */
// POST handlers are never cached and the default runtime is Node.js, so neither needs to be declared
// (and `runtime`/`dynamic` segment options are rejected when Cache Components is enabled).
export const maxDuration = 300;

function authorized(req: Request, secret: string): boolean {
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const secret = process.env.AI_WORKER_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "dinonaktifkan" }, { status: 503 });
  if (!authorized(req, secret)) return NextResponse.json({ error: "tidak_berwenang" }, { status: 401 });

  const summary = await runAiWorker(5);
  if (!summary) return NextResponse.json({ error: "supabase_belum_dikonfigurasi" }, { status: 503 });
  return NextResponse.json(summary);
}
