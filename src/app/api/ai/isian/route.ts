import { can } from "@/lib/auth/permissions";
import type { Role } from "@/lib/calc/status";
import { handleIsian } from "@/lib/ai/isian-handler";
import { readAiConfig, suggestIsian } from "@/lib/ai/provider";
import { authenticateBearer, supabaseAuthDeps } from "@/lib/ai/request-auth";

/**
 * Suggests form fields from a free-text note. Anyone who may create incidents (see "kejadian.buat") may use it: the caller sends their own
 * Supabase access token. Answers directly and stores nothing. Disabled while no AI key is configured.
 */
export const maxDuration = 60;

/** Same roles as creating an incident, so the helper is available wherever the form is. */
const CREATORS = (["petugas", "validator", "pimpinan", "admin", "system_admin"] as const satisfies readonly Role[]).filter((r) => can(r, "kejadian.buat"));

export async function POST(req: Request) {
  const authDeps = supabaseAuthDeps(process.env);
  if (!authDeps) return Response.json({ error: "supabase_belum_dikonfigurasi" }, { status: 503 });
  return handleIsian(req, {
    authenticate: (r) => authenticateBearer(r, authDeps, CREATORS),
    config: readAiConfig(process.env),
    suggest: (note, today, config) => suggestIsian(note, today, config),
    now: () => new Date(),
  });
}
