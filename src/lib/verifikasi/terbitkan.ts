/**
 * Calls the `terbitkan_berkas` RPC and turns every outcome into a safe, user-facing result.
 * Raw database errors and the token never reach the UI text.
 */

export interface RpcClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
}

export type HasilTerbit = { ok: true; nomor: string; token: string } | { ok: false; pesan: string };

const PESAN_UMUM = "Berkas belum dapat diterbitkan. Coba lagi nanti.";
const PESAN_JARINGAN = "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.";
const PESAN_SESI = "Sesi masuk tidak valid atau peran Anda tidak diizinkan. Masuk ulang saat online.";

/** One entry per RAISE EXCEPTION message of terbitkan_berkas. */
const PESAN_RPC: ReadonlyArray<readonly [string, string]> = [
  ["peran_tidak_diizinkan", "Peran Anda tidak diizinkan menerbitkan berkas."],
  ["kejadian_tidak_ditemukan", "Kejadian tidak ditemukan di server. Pastikan sudah tersinkron."],
  ["kejadian_belum_tervalidasi", "Kejadian ini belum tervalidasi, jadi belum bisa diterbitkan."],
  ["kejadian_tanpa_komponen", "Kejadian ini belum memiliki komponen penilaian."],
  ["komponen_belum_final", "Masih ada komponen yang nilai finalnya belum ditetapkan."],
  ["hash_gagal", "Server gagal menyusun sidik berkas. Coba lagi nanti."],
];

const TOKEN = /^[0-9a-f]{64}$/i;

function petakanError(e: { message: string; code?: string }): string {
  const msg = typeof e.message === "string" ? e.message : "";
  for (const [kode, pesan] of PESAN_RPC) if (msg.includes(kode)) return pesan;
  if (e.code === "42501" || /permission denied|jwt/i.test(msg)) return PESAN_SESI;
  if (/failed to fetch|network|fetch/i.test(msg)) return PESAN_JARINGAN;
  return PESAN_UMUM;
}

async function panggil(client: RpcClient, kejadianId: string) {
  try {
    return await client.rpc("terbitkan_berkas", { p_kejadian_id: kejadianId });
  } catch {
    return null;
  }
}

export async function terbitkanBerkas(client: RpcClient, kejadianId: string): Promise<HasilTerbit> {
  const res = await panggil(client, kejadianId);
  if (res === null) return { ok: false, pesan: PESAN_JARINGAN };
  if (res.error) return { ok: false, pesan: petakanError(res.error) };

  const row = Array.isArray(res.data) ? res.data[0] : res.data;
  if (typeof row !== "object" || row === null) return { ok: false, pesan: PESAN_UMUM };

  const { token, nomor_berkas: nomor } = row as Record<string, unknown>;
  if (typeof token !== "string" || !TOKEN.test(token)) return { ok: false, pesan: PESAN_UMUM };
  if (typeof nomor !== "string" || nomor.trim() === "") return { ok: false, pesan: PESAN_UMUM };
  return { ok: true, nomor, token };
}