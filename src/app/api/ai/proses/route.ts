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

function matches(given: string, secret: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Two callers are allowed: a manual or external call with AI_WORKER_SECRET, and Vercel's scheduler, which sends
 * CRON_SECRET (when set) as a bearer token. Each secret is optional; the endpoint stays disabled with neither.
 */
function authorized(req: Request, secrets: string[]): boolean {
  const given = req.headers.get("authorization") ?? "";
  return secrets.map((s) => matches(given, s)).some(Boolean);
}

export async function POST(req: Request) {
  return handle(req);
}

// Vercel's scheduler sends GET for Cron-style path targets unless told otherwise; the schedule is configured for
// POST, but a GET with the same secret is treated the same so a misconfigured method does not silently do nothing.
export async function GET(req: Request) {
  return handle(req);
}

async function handle(req: Request) {
  const secrets = [process.env.AI_WORKER_SECRET, process.env.CRON_SECRET]
    .map((s) => s?.trim() ?? "")
    .filter((s) => s.length > 0);
  if (secrets.length === 0) return NextResponse.json({ error: "dinonaktifkan" }, { status: 503 });
  if (!authorized(req, secrets)) return NextResponse.json({ error: "tidak_berwenang" }, { status: 401 });

  const summary = await runAiWorker(5);
  if (!summary) return NextResponse.json({ error: "supabase_belum_dikonfigurasi" }, { status: 503 });
  return NextResponse.json(summary);
}
