import { buildIsianPrompt, ISIAN_PROMPT_VERSION, PHOTO_DESCRIPTION_PROMPT, PHOTO_DESCRIPTION_PROMPT_VERSION } from "./prompt";
import { parsePhotoDescription, type PhotoDescription } from "./description";
import { parseIsian, type IsianSaran } from "./isian";

/**
 * Server-side adapter for an OpenAI-compatible chat completions API with image input (e.g. DeepSeek).
 * The key is read from the server environment only. Never import this file from a client component.
 *
 * A failure here must never block recording or validation: callers treat any non-ok result as
 * "no suggestion available" and carry on.
 */

export type AiConfig = { baseUrl: string; apiKey: string; model: string };

export function readAiConfig(env: Record<string, string | undefined> = process.env): AiConfig | null {
  const apiKey = env.AI_API_KEY?.trim();
  const model = env.AI_MODEL?.trim();
  if (!apiKey || !model) return null;
  const baseUrl = (env.AI_BASE_URL?.trim() || "https://api.deepseek.com").replace(/\/+$/, "");
  return { baseUrl, apiKey, model };
}

export type DescribeResult =
  | { ok: true; value: PhotoDescription; model: string; promptVersion: string }
  | { ok: false; reason: "tidak_dikonfigurasi" | "ditolak" | "gagal" | "tidak_terbaca" };

export type DescribeOptions = { timeoutMs?: number; fetchImpl?: typeof fetch };

export type IsianResult =
  | { ok: true; saran: IsianSaran; model: string; promptVersion: string }
  | { ok: false; reason: "tidak_dikonfigurasi" | "ditolak" | "gagal" | "tidak_terbaca" };

/**
 * Suggests form fields from a free-text note. `note` must already have personal data masked (see redactPersonal).
 * Like the photo description, any failure means "no suggestion": the officer fills the form by hand as usual.
 */
export async function suggestIsian(
  note: string,
  today: string,
  config: AiConfig | null,
  opts: DescribeOptions = {},
): Promise<IsianResult> {
  if (!config) return { ok: false, reason: "tidak_dikonfigurasi" };
  const doFetch = opts.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        messages: [{ role: "user", content: buildIsianPrompt(note, today) }],
      }),
    });
    if (!res.ok) return { ok: false, reason: res.status === 400 || res.status === 422 ? "ditolak" : "gagal" };
    const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
    const choice = data.choices?.[0];
    if (choice?.finish_reason === "content_filter") return { ok: false, reason: "ditolak" };
    const parsed = parseIsian(choice?.message?.content ?? "", today);
    if (!parsed.ok) return { ok: false, reason: "tidak_terbaca" };
    return { ok: true, saran: parsed.saran, model: config.model, promptVersion: ISIAN_PROMPT_VERSION };
  } catch {
    return { ok: false, reason: "gagal" };
  }
}

/**
 * @param jpegBase64 photo already orientation-corrected and shrunk, with EXIF removed (done before this call).
 */
export async function describePhoto(
  jpegBase64: string,
  config: AiConfig | null,
  opts: DescribeOptions = {},
): Promise<DescribeResult> {
  if (!config) return { ok: false, reason: "tidak_dikonfigurasi" };
  const doFetch = opts.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: PHOTO_DESCRIPTION_PROMPT },
              {
                type: "image_url",
                image_url: { url: `data:image/jpeg;base64,${jpegBase64}`, detail: "low" },
              },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return { ok: false, reason: res.status === 400 || res.status === 422 ? "ditolak" : "gagal" };
    const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
    const choice = data.choices?.[0];
    if (choice?.finish_reason === "content_filter") return { ok: false, reason: "ditolak" };
    const parsed = parsePhotoDescription(choice?.message?.content ?? "");
    if (!parsed.ok) return { ok: false, reason: "tidak_terbaca" };
    return { ok: true, value: parsed.value, model: config.model, promptVersion: PHOTO_DESCRIPTION_PROMPT_VERSION };
  } catch {
    return { ok: false, reason: "gagal" };
  }
}
