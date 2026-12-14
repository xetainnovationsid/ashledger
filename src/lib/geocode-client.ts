"use client";

import { supabaseBrowser } from "./supabase/client";
import type { PlaceGuess } from "./geocode";

/** Browser side of "fill the address from my coordinates". Sends the signed-in user's own access token and the coordinate only. */

const MESSAGE: Record<string, string> = {
  belum_masuk: "Sesi sudah berakhir. Masuk kembali untuk mengisi alamat otomatis.",
  tidak_berwenang: "Akun ini tidak dapat mengisi alamat otomatis.",
  di_luar_surabaya: "Lokasi berada di luar Kota Surabaya.",
};

export async function requestPlace(lat: number, lng: number): Promise<PlaceGuess> {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("Perangkat sedang tidak tersambung.");
  const { data } = await supabaseBrowser().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error(MESSAGE.belum_masuk);
  let res: Response;
  try {
    res = await fetch("/api/geocode", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ lat, lng }),
    });
  } catch {
    throw new Error("Layanan alamat tidak dapat dihubungi.");
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error((err?.error && MESSAGE[err.error]) || "Alamat belum dapat diisi otomatis.");
  }
  return ((await res.json()) as { place: PlaceGuess }).place;
}
