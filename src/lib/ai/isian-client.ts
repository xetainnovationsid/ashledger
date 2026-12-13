"use client";

import { supabaseBrowser } from "../supabase/client";
import type { IsianSaran } from "./isian";

/** Browser side of "suggest form fields from a note". Sends the signed-in user's own access token. */

export interface IsianResponse {
  saran: IsianSaran;
  model: string;
  promptVersi: string;
  disamarkan: number;
}

const MESSAGE: Record<string, string> = {
  belum_masuk: "Sesi sudah berakhir. Masuk kembali untuk memakai fitur ini.",
  tidak_berwenang: "Akun ini tidak dapat memakai fitur ini.",
  dinonaktifkan: "Fitur ini belum diaktifkan. Isi kolom secara manual.",
  teks_tidak_valid: "Catatan terlalu pendek atau terlalu panjang (10–1500 karakter).",
  ditolak: "Catatan ini tidak dapat diproses. Isi kolom secara manual.",
};
const FALLBACK = "Usulan belum dapat dibuat. Isi kolom secara manual, atau coba lagi saat tersambung.";

export async function requestIsian(teks: string): Promise<IsianResponse> {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("Perangkat sedang tidak tersambung. Isi kolom secara manual.");
  const { data } = await supabaseBrowser().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error(MESSAGE.belum_masuk);
  let res: Response;
  try {
    res = await fetch("/api/ai/isian", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ teks }),
    });
  } catch {
    throw new Error(FALLBACK);
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error((err?.error && MESSAGE[err.error]) || FALLBACK);
  }
  return (await res.json()) as IsianResponse;
}
