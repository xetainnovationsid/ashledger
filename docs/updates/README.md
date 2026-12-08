# Dokumentasi Pembaruan Ashledger

Kumpulan dokumen ini merangkum seluruh pembaruan terbaru pada **Ashledger** setelah commit `52a8cb7`, mencakup pembaruan desain & animasi antarmuka, integrasi autentikasi Supabase + Google OAuth, serta perlindungan CAPTCHA menggunakan Cloudflare Turnstile.

## Daftar Dokumen

1. [01. Pembaruan UI, Desain Sistem, dan Animasi](./01-ui-dan-animasi.md)
   - Palet *Surabaya royal cobalt & heraldic gold* (`src/app/globals.css`), latar grid `.bg-page-grid`, dokumen `DESIGN.md`, primitif animasi `src/components/motion.tsx`, dan komponen beranda interaktif `src/components/home-interactive.tsx`.
2. [02. Integrasi Supabase & Google OAuth](./02-integrasi-supabase-dan-oauth.md)
   - Integrasi `src/lib/supabase/client.ts`, alur PKCE Google OAuth (`signInWithGoogle`, `completeOAuthSignIn`, `src/app/auth/callback/page.tsx`), mode fallback demo, serta catatan penyelesaian kendala (rate limit email, HTTP 431, dan redirect URL).
3. [03. CAPTCHA Login (Cloudflare Turnstile)](./03-captcha-turnstile.md)
   - Komponen `src/components/turnstile-widget.tsx`, integrasi pada `src/components/login-form.tsx` dan `signInWithPassword`, serta panduan konfigurasi Cloudflare Turnstile dan Supabase Attack Protection.
4. [04. Dokumentasi Perubahan UI/UX Redesign](./04-ui-ux-redesign.md)
   - Rangkuman lengkap redesign Fase 1–5 (`6372d4a` s.d. `aeae22c`) mencakup 38 file: token desain, 10 komponen UI standar, seluruh halaman publik & operasional, perbaikan *underline* navbar, dan pembersihan label `(placeholder)`.

## Ringkasan File Baru & Terubah

| Kategori | File Utama |
|---|---|
| Desain & Dokumentasi | `DESIGN.md`, `docs/redesign-guidelines.md`, `docs/updates/04-ui-ux-redesign.md`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/manifest.ts`, `src/app/icon.svg` |
| Motion & Halaman Publik | `src/components/motion.tsx`, `src/components/home-interactive.tsx`, `src/app/page.tsx`, `src/app/kondisi-saat-ini/page.tsx`, `src/app/metodologi/page.tsx`, `src/app/kamus-data/page.tsx`, `src/app/panduan/page.tsx` |
| Komponen UI & Workflow | `src/components/ui/index.tsx`, `src/components/home-actions.tsx`, `src/components/baseline-charts.tsx`, `src/components/damage-picker.tsx`, `src/components/dashboard/rekap.tsx`, `src/components/kejadian-list.tsx`, `src/components/metodologi-view.tsx`, `src/components/panduan-view.tsx`, `src/components/pdf/report-document.tsx`, `src/components/user-menu.tsx`, `src/components/validasi-queue.tsx`, `src/components/wizard/wizard.tsx` |
| Autentikasi & CAPTCHA | `src/lib/supabase/client.ts`, `src/app/auth/callback/page.tsx`, `src/components/login-form.tsx`, `src/components/turnstile-widget.tsx`, `.env.example` |
| Pengujian & Dependensi | `src/lib/contrast.test.ts`, `package.json`, `package-lock.json` |

## Status Verifikasi Terakhir

- `npm run lint`: lolos (0 errors, 0 warnings)
- `npx next typegen && npx tsc --noEmit`: lolos tanpa error tipe
- `npm test`: 22 file test, 257 test cases lolos
