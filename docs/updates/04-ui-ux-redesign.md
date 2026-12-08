# 04. Dokumentasi Perubahan UI/UX Redesign Ashledger

Dokumen ini merangkum seluruh perubahan antarmuka (*Visual Improvement*) yang dilakukan berdasarkan dokumen **Screening UI/UX Redesign Ashledger** serta acuan [redesign-guidelines.md](../redesign-guidelines.md).

## 1. Ringkasan & Batasan yang Dijaga

- **Total cakupan**: 7 commit (`6372d4a` s.d. `aeae22c`), mencakup 38 file (`+2553 / -881` baris).
- **Bagian yang tidak diubah** (terverifikasi `git diff --stat 6372d4a~1..HEAD -- src/lib/calc/ src/lib/auth/ src/lib/sync/ supabase/` kosong):
  - Rumus kalkulasi kerugian dan faktor depresiasi (`src/lib/calc/`)
  - Sistem autentikasi dan hak akses/peran (`src/lib/auth/`)
  - Mekanisme penyimpanan *offline* Dexie/outbox dan sinkronisasi (`src/lib/sync/`)
  - Skema database, *migration*, dan RLS (`supabase/`)

## 2. Daftar Commit

| Commit | Ringkasan |
|---|---|
| `6372d4a` | Panduan redesign (`AGENTS.md`, `CLAUDE.md`, `docs/redesign-guidelines.md`) & Fase 1 (token CSS, 10 komponen UI standar, navbar responsif) |
| `1bfed4a` | Fase 2 — Redesign halaman dokumentasi (`/metodologi`, `/panduan`, `/kamus-data`) |
| `e7028d7` | Fase 3 — Redesign halaman statistik historis & dashboard (`/kondisi-saat-ini`, `/dashboard`, `/kualitas-data`) |
| `cc6fdbb` | Fase 4 — Redesign halaman operasional, validasi, audit, & referensi admin (`/kejadian`, `/validasi`, `/audit`, `/admin/referensi`) |
| `65ccb46` | Fase 5 — Redesign formulir wizard 4-langkah, detail kejadian, foto bukti, & penyeragaman dropdown/alert |
| `390932a` | Perbaikan stabilitas *underline* navbar aktif saat berpindah rute & pembersihan label `(placeholder)` di tabel audit |
| `aeae22c` | Pembersihan suffix `(placeholder)` pada tampilan label versi referensi di seluruh halaman dan laporan PDF |

## 3. Rincian Perubahan per Fase

### A. Dokumentasi & Guardrail AI
- `docs/redesign-guidelines.md` — Acuan tunggal berisi tujuan, 5 batasan keras, target pengguna, tabel fokus perbaikan per halaman, 10 komponen UI standar, dan 7 kriteria verifikasi.
- `AGENTS.md` & `CLAUDE.md` — Penambahan aturan singkat *scope & guardrails* UI/UX Redesign serta pointer ke `docs/redesign-guidelines.md`.

### B. Fase 1 — Fondasi Design System, Komponen UI Standar, & Navigation Bar
- `src/app/globals.css` — Penambahan token semantik (`--surface-elevated`, `--success-bg`, `--success-fg`, `--accent-gold`) dan kelas utilitas `.select-ledger` untuk konsistensi ikon panah pada `<select>`.
- `src/components/ui/index.tsx` — Standarisasi 10 komponen UI:
  - `Button` / `buttonClass` (varian `primary`, `secondary`, `ghost` dan ukuran `md` 48px / `sm` 40px)
  - `inputClass`, `selectClass`, `textareaClass`, `Field` (dukungan `description` & `required`), dan `Hint`
  - `Badge` (varian `neutral`, `info`, `notice`, `success`)
  - `Card`, `CardHeader`, dan `PageHeader`
  - `StatCard` (penekanan angka `tabular-nums`)
  - `Alert` (varian `neutral`, `info`, `notice`, `success` dengan aksen tepi & slot aksi)
  - `Table`, `TableHead`, `TableBody`, `TableRow`, `Th`, `Td` (dukungan `numeric` rata kanan)
- `src/components/user-menu.tsx` — Penyesuaian breakpoint menu desktop ke `lg`, `whitespace-nowrap`, penambahan menu **Kamus Data** serta grup **Dokumentasi** di drawer mobile.
- `src/app/page.tsx` — Penggunaan `Alert` pada catatan status angka referensi di Landing Page.

### C. Fase 2 — Halaman Dokumentasi & Referensi Publik
- `src/app/metodologi/page.tsx` & `src/components/metodologi-view.tsx` — Penambahan `PageHeader`, navigasi lompat cepat antar-bagian, pemisahan visual rumus KaTeX dengan penjelasan variabel, contoh perhitungan berurutan (`Langkah 1`–`3`), `Table` standar untuk tabel referensi, dan `Alert` status contoh kerja.
- `src/app/panduan/page.tsx` & `src/components/panduan-view.tsx` — Penambahan `PageHeader`, layout 5 langkah kerja bernomor (`01`–`05`), `Alert` catatan khusus & mode *offline*, kartu aktivitas terstruktur, dan kartu pita kerusakan responsif.
- `src/app/kamus-data/page.tsx` & `src/components/kamus-view.tsx` — Penambahan `PageHeader`, bilah pencarian dengan tombol hapus cepat & penghitung hasil, filter kategori tabel, perbedaan visual nama kolom (`code`) vs deskripsi, serta `Table` di desktop dan kartu bertumpuk di mobile (`md:hidden`).

### D. Fase 3 — Halaman Statistik Historis & Dashboard
- `src/app/kondisi-saat-ini/page.tsx` & `src/components/baseline-charts.tsx` — Pemisahan metadata periode/sumber di `PageHeader`, 6 `StatCard`, `Alert` pola kelipatan Rp 500.000, `Table` distribusi & rincian bulanan (`numeric`), serta grafik dengan `<Legend />`, tooltip lengkap, dan kontras warna seri (`#7ca4ff` & `#facc15`).
- `src/app/dashboard/page.tsx` & `src/components/dashboard/rekap.tsx` — Penambahan `PageHeader` dengan tautan cepat, toolbar filter tahun (`selectClass`) + ekspor CSV, 8 `StatCard`, ringkasan kelompok aset, serta rincian `Table` pada tiap grafik.
- `src/app/kualitas-data/page.tsx` & `src/components/dashboard/kualitas.tsx` — Penambahan `PageHeader`, 3 `StatCard` ringkasan, layout 2 kolom untuk kelengkapan & keterlacakan, serta `Table` untuk nilai awal berulang.

### E. Fase 4 — Halaman Operasional, Validasi, Audit, & Referensi Admin
- `src/app/kejadian/page.tsx` & `src/components/kejadian-list.tsx` — Penambahan `PageHeader`, pencarian kejadian, filter status (`Semua`, `Draft`, `Diajukan`, `Dikembalikan`, `Divalidasi`, `Ditutup`), `Badge` semantik, dan `Alert` pengingat tindak lanjut.
- `src/app/validasi/page.tsx`, `src/components/validasi-queue.tsx`, & `src/components/review-panel.tsx` — Penambahan `PageHeader`, 4 `StatCard` ringkasan antrean validasi, kartu peninjauan per komponen yang memisahkan rentang penilai vs nilai awal, area catatan `textareaClass`, serta `Alert` pemisahan peran & syarat validasi/penutupan.
- `src/app/audit/page.tsx` & `src/components/audit-table.tsx` — Penambahan `PageHeader` dan penyeragaman tabel riwayat audit dengan `Table` & `Badge` aksi (`Dibuat`, `Diubah`, `Dihapus`).
- `src/app/admin/referensi/page.tsx` & `src/components/referensi-list.tsx` — Penambahan `PageHeader`, `Alert` status referensi, form buat versi baru yang rapi, dan daftar versi dengan `Badge` status seragam.

### F. Fase 5 — Formulir Wizard, Detail Kejadian, & Penyeragaman Kontrol
- `src/components/wizard/wizard.tsx`, `step-kejadian.tsx`, `step-aset.tsx`, `step-kerusakan.tsx`, `step-hasil.tsx` — Penyeragaman seluruh `<select>` (`selectClass`), `<textarea>` (`textareaClass`), `CardHeader` ber-*eyebrow*, tombol cepat `size="sm"`, serta `Alert` untuk catatan validator dan daftar kelengkapan pengajuan.
- `src/components/kejadian-detail.tsx` — Penambahan header terstruktur dengan `Badge` status semantik, `Alert` catatan pengembalian & resolusi konflik sinkronisasi, serta `CardHeader` pada detail kejadian, nilai final, dan catatan.
- `src/components/photo-section.tsx` & `src/components/referensi-editor.tsx` — Penyeragaman dropdown `selectClass` dan penambahan `CardHeader` pada bagian foto bukti.

### G. Perbaikan Pasca-Uji
- `src/components/user-menu.tsx` — Mengganti `motion.span` (`layoutId="desktop-nav-pill"`) dengan `span` tetap berbasis `transition-opacity` agar garis bawah menu aktif tidak melayang dari arah acak saat berpindah halaman dalam kondisi scroll.
- `src/lib/labels.ts`, `audit-table.tsx`, `referensi-list.tsx`, `referensi-editor.tsx`, `kejadian-detail.tsx`, & `src/components/pdf/report-document.tsx` — Menambahkan helper `cleanVersionLabel()` untuk menghapus teks `(placeholder)` dari label versi referensi di seluruh halaman UI dan laporan PDF tanpa mengubah data referensi inti maupun migrasi database.

## 4. Status Verifikasi Terakhir

Seluruh pemeriksaan otomatis dijalankan setelah commit terakhir (`aeae22c`):
- `npm run lint`: lolos (0 error, 0 warning)
- `npx tsc --noEmit`: lolos
- `npm test`: **22/22 file test, 257/257 test lolos**
- `npm run build`: lolos (25/25 route terbangun bersih)
