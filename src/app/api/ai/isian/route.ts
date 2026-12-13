import { handleIsian } from "@/lib/ai/isian-handler";
import { readAiConfig, suggestIsian } from "@/lib/ai/provider";
import { authenticateBearer, supabaseAuthDeps } from "@/lib/ai/request-auth";

/**
 * Suggests form fields from a free-text note. Signed-in officers (petugas, admin) only: the caller sends their own
 * Supabase access token. Answers directly and stores nothing. Disabled while no AI key is configured.
 */
export const maxDuration = 60;

export async function POST(req: Request) {
  const authDeps = supabaseAuthDeps(process.env);
  if (!authDeps) return Response.json({ error: "supabase_belum_dikonfigurasi" }, { status: 503 });
  return handleIsian(req, {
    authenticate: (r) => authenticateBearer(r, authDeps, ["petugas", "admin"]),
    config: readAiConfig(process.env),
    suggest: (note, today, config) => suggestIsian(note, today, config),
    now: () => new Date(),
  });
}
