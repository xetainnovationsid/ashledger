# 01. Pembaruan UI, Desain Sistem, dan Animasi

Pembaruan ini menyatukan identitas visual Ashledger dengan palet *Surabaya royal cobalt & heraldic gold*, menambahkan sistem animasi berbasis `motion/react`, serta merapikan interaksi di halaman beranda dan modul operasional.

## 1. Desain Sistem & Tema (`src/app/globals.css`, `DESIGN.md`)

- **Palet warna kontras tinggi (WCAG AA)** di `src/app/globals.css`:
  - `--background`: `#091b54`
  - `--surface`: `#0f266e`
  - `--foreground`: `#f4f6fc`
  - `--muted`: `#b3c4eb`
  - `--border`: `#254396`
  - `--primary`: `#7ca4ff`, `--primary-foreground`: `#071440`
  - `--notice-bg`: `#292007`, `--notice-fg`: `#fde047`
- **Latar Grid Tunggal (`.bg-page-grid`)**:
  - Menggunakan pola grid `48px x 48px` terpusat (`background-position: center 64px`) agar transisi antar-bagian dan klik poin di halaman tetap mulus tanpa patahan grid.
- **Kontrol Fokus & Slider**:
  - `focus-visible` memakai outline `#facc15` untuk aksesibilitas keyboard.
  - Kelas `.ledger-slider` menyediakan styling slider presisi dengan thumb berwarna `#facc15`.
- **Dokumen Desain**: `DESIGN.md` ditambahkan sebagai rujukan arsitektur, peran pengguna, alur status, model perhitungan rentang, dan standar keamanan data.

## 2. Sistem Motion (`src/components/motion.tsx`)

- `MotionProvider`: Membungkus aplikasi dengan `<MotionConfig reducedMotion="user">` sehingga otomatis menghormati preferensi *reduced motion* OS.
- `LEDGER_EASE`: Kurva easing standar `[0.22, 1, 0.36, 1]`.
- `ScrollProgress`: Indikator progres gulir pada header menggunakan `useScroll`, `useSpring`, dan `useTransform` tanpa memicu re-render React saat scroll.
- `Reveal`: Primitif animasi kemunculan elemen saat masuk viewport (`whileInView`, `viewport={{ once: true, amount: 0.14 }}`).
- `SpringNumber`: Interpolasi angka (seperti nilai Rupiah) secara halus dengan `useMotionValue` + `useSpring`.

## 3. Beranda Interaktif & Penyesuaian Komponen

- **`src/components/home-interactive.tsx`**:
  - `HomeHero` menampilkan tipografi editorial dengan rumus pecahan KaTeX dan aksi cepat `HomeActions`.
  - Simulasi interaktif kerusakan (`terdampak`, `ringan`, `berat`, `hancur`), preset umur bangunan, dan angka bergerak halus melalui `SpringNumber`.
- **Penyesuaian halaman & komponen**:
  - Pembaruan tata letak, kontras, dan tipografi pada `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/kondisi-saat-ini/page.tsx`, `src/app/metodologi/page.tsx`, `src/app/kamus-data/page.tsx`, `src/app/panduan/page.tsx`.
  - Penyelarasan komponen di `src/components/ui/index.tsx`, `src/components/baseline-charts.tsx`, `src/components/damage-picker.tsx`, `src/components/dashboard/rekap.tsx`, `src/components/kejadian-list.tsx`, `src/components/metodologi-view.tsx`, `src/components/panduan-view.tsx`, `src/components/pdf/report-document.tsx`, `src/components/user-menu.tsx`, `src/components/validasi-queue.tsx`, dan `src/components/wizard/wizard.tsx`.
  - Pengujian kontras diperbarui di `src/lib/contrast.test.ts`.
