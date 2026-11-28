# 02. Integrasi Supabase & Google OAuth

Pembaruan ini menghubungkan halaman `/masuk` dan manajemen sesi ke project Supabase **Ashledger**, mendukung login Google OAuth (PKCE) maupun email/password, sambil mempertahankan mode demo saat env Supabase belum diatur.

## 1. Klien Supabase & Fungsi Autentikasi (`src/lib/supabase/client.ts`)

- `supabaseConfigured`: Bernilai `true` apabila `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` tersedia.
- `supabaseBrowser()`: Singleton browser client menggunakan `@supabase/supabase-js`.
- `signInWithPassword(email, password, captchaToken?)`: Autentikasi email/kata sandi ke Supabase Auth (mendukung token CAPTCHA opsional).
- `signInWithGoogle()`: Memulai alur OAuth Google dengan `redirectTo: ${window.location.origin}/auth/callback`.
- `completeOAuthSignIn(code)`: Menyelesaikan callback PKCE (`exchangeCodeForSession(code)`), membaca sesi aktif, dan mengambil profil/peran pengguna dari tabel `profiles` (atau fallback aman ke metadata/default peran).
- `signOut()`: Mengakhiri sesi Supabase di sisi klien.

## 2. Halaman Callback OAuth (`src/app/auth/callback/page.tsx`)

- Menangani parameter query `?code=` atau `?error=` / `?error_description=` dari Supabase/Google.
- Memanggil `completeOAuthSignIn(code)` lalu menyimpan sesi via `setSession(session)`.
- Mengarahkan pengguna otomatis berdasarkan peran:
  - `validator` → `/validasi`
  - `admin` → `/admin/referensi`
  - peran lainnya → `/kejadian`
- Jika terjadi error (misalnya sesi kedaluwarsa atau gagal verifikasi), menampilkan kartu pesan error dengan tombol kembali ke `/masuk`.

## 3. Halaman Masuk (`src/components/login-form.tsx`) & Menu Pengguna (`src/components/user-menu.tsx`)

- Jika `supabaseConfigured` bernilai `false`, form otomatis menampilkan pemilih akun demo lokal.
- Jika `supabaseConfigured` bernilai `true`, form menampilkan tombol **Masuk dengan Google** serta form **Email & Kata Sandi**.
- `UserMenu` menampilkan identitas pengguna aktif dan aksi keluar (*sign out*) sesuai mode sesi.

## 4. Konfigurasi Environment & Dashboard Supabase

1. **File `.env.local`** (tidak di-commit ke git):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   ```
2. **Supabase Dashboard**:
   - **Authentication → Providers → Google**: Aktifkan provider Google dan isi **Client ID** & **Client Secret** dari Google Cloud Console.
   - **Authentication → URL Configuration**: Pastikan **Site URL** dan **Redirect URLs** mencakup `http://localhost:3000/auth/callback` (serta domain produksi saat deploy).

## 5. Catatan Kendala yang Telah Diselesaikan

- **Email Rate Limit / Error Sending Invite Email**: Terjadi saat mencoba mengundang user lewat email bawaan Supabase tanpa custom SMTP. Dialihkan ke alur **Google OAuth** agar registrasi/login berjalan tanpa terhambat kuota email default.
- **HTTP ERROR 431 (Request Header Fields Too Large)**: Terjadi di `localhost:3000` akibat ukuran cookie/header sesi yang menumpuk saat pengujian. Diatasi dengan membersihkan cookie `localhost` di browser dan memastikan alur callback PKCE berjalan bersih.
