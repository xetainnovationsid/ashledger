# 03. CAPTCHA Login (Cloudflare Turnstile)

Pembaruan ini menambahkan verifikasi **Cloudflare Turnstile** di halaman `/masuk` untuk melindungi alur login dari bot dan penyalahgunaan, terintegrasi langsung dengan **Supabase Attack Protection**.

## 1. Komponen Widget (`src/components/turnstile-widget.tsx`)

- Memuat skrip resmi Cloudflare Turnstile secara eksplisit:
  `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`
- Merender widget dengan tema `dark` (selaras dengan palet cobalt Ashledger) dan bahasa `id`.
- Mengirim token verifikasi ke parent melalui callback `onToken(token | null)` pada event `callback`, `expired-callback`, dan `error-callback`.
- Mendukung `resetSignal` untuk me-reset challenge saat percobaan login gagal, serta membersihkan widget (`window.turnstile.remove(...)`) saat komponen unmount.

## 2. Integrasi pada Login & Supabase Auth

- **`src/components/login-form.tsx`**:
  - Membaca `NEXT_PUBLIC_TURNSTILE_SITE_KEY` dari environment variable.
  - Jika `NEXT_PUBLIC_TURNSTILE_SITE_KEY` terisi (`captchaRequired = true`):
    - Merender `<TurnstileWidget />` di form login.
    - Menonaktifkan tombol **Masuk dengan Google** dan tombol submit **Masuk** sampai `captchaToken` valid diterima (`captchaReady`).
    - Mengirim `captchaToken` ke `signInWithPassword(email, password, captchaToken ?? undefined)`.
    - Memicu `resetSignal` dan mengosongkan token jika login gagal agar pengguna mendapat token baru.
  - Jika `NEXT_PUBLIC_TURNSTILE_SITE_KEY` kosong, `captchaRequired` bernilai `false` sehingga login tidak terblokir sebelum kunci dikonfigurasi.
- **`src/lib/supabase/client.ts`**:
  - `signInWithPassword` meneruskan `options: captchaToken ? { captchaToken } : undefined` ke `sb.auth.signInWithPassword(...)`.
- **`.env.example`**:
  - Menambahkan `NEXT_PUBLIC_TURNSTILE_SITE_KEY=` beserta komentar penjelasannya.

## 3. Panduan Aktivasi End-to-End

1. **Cloudflare Dashboard → Turnstile → Add Widget**:
   - **Widget name**: `Ashledger`
   - **Hostname Management**: tambahkan `localhost` (dan domain produksi saat deploy).
   - **Widget Mode**: `Managed (Recommended)`.
   - Klik **Create** untuk memperoleh **Site Key** dan **Secret Key**.
2. **Environment Lokal (`.env.local`)**:
   ```env
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=<Site Key dari Cloudflare>
   ```
   Lalu restart server dev (`npm run dev`).
3. **Supabase Dashboard → Authentication → Attack Protection**:
   - Aktifkan **Enable Captcha protection**.
   - Pilih provider **Cloudflare Turnstile**.
   - Masukkan **Secret Key** dari Cloudflare lalu simpan perubahan.
