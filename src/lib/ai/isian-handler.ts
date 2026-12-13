import type { AiConfig, IsianResult } from "./provider";
import { redactPersonal } from "./isian";
import type { AuthResult } from "./request-auth";

/**
 * Request handling for "suggest form fields from a note", kept apart from the Next.js route so it can be tested
 * with fakes. The note is never stored and never logged, and the response never echoes it back.
 */

export const NOTE_MIN = 10;
export const NOTE_MAX = 1500;

export interface IsianDeps {
  authenticate(req: Request): Promise<AuthResult>;
  config: AiConfig | null;
  suggest(note: string, today: string, config: AiConfig | null): Promise<IsianResult>;
  now(): Date;
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Today's date in Surabaya (UTC+7), as YYYY-MM-DD. */
export function todayJakarta(now: Date): string {
  return new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

export async function handleIsian(req: Request, deps: IsianDeps): Promise<Response> {
  const auth = await deps.authenticate(req);
  if (!auth.ok) return json({ error: auth.status === 401 ? "belum_masuk" : "tidak_berwenang" }, auth.status);
  if (!deps.config) return json({ error: "dinonaktifkan" }, 503);

  const raw = await req.text();
  // The limit is on the raw body, so an oversized request is refused before anything is parsed.
  if (raw.length > NOTE_MAX * 4 + 200) return json({ error: "teks_tidak_valid" }, 413);
  let teks: unknown;
  try {
    teks = (JSON.parse(raw) as { teks?: unknown }).teks;
  } catch {
    return json({ error: "teks_tidak_valid" }, 400);
  }
  if (typeof teks !== "string") return json({ error: "teks_tidak_valid" }, 400);
  const note = teks.trim();
  if (note.length < NOTE_MIN || note.length > NOTE_MAX) return json({ error: "teks_tidak_valid" }, 400);

  const masked = redactPersonal(note);
  const today = todayJakarta(deps.now());
  const result = await deps.suggest(masked.text, today, deps.config);
  if (!result.ok) {
    const status = result.reason === "tidak_dikonfigurasi" ? 503 : result.reason === "ditolak" ? 422 : 502;
    return json({ error: result.reason }, status);
  }
  return json({ saran: result.saran, model: result.model, promptVersi: result.promptVersion, disamarkan: masked.count });
}
