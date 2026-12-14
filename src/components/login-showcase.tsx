"use client";

import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Flame,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LEDGER_EASE } from "@/components/motion";
import { Badge } from "@/components/ui";

interface Stage {
  id: string;
  step: string;
  label: string;
  role: string;
  title: string;
  summary: string;
  icon: typeof Flame;
  highlights: { label: string; value: string; note: string }[];
  chips: { text: string; tone: "info" | "success" | "notice" | "neutral" }[];
}

const STAGES: Stage[] = [
  {
    id: "lapangan",
    step: "01",
    label: "Lapangan",
    role: "Petugas Investigasi",
    title: "Catat kejadian cepat, tetap jalan meski tanpa sinyal",
    summary:
      "Rekam lokasi, luas terdampak, komponen bangunan/isi/kendaraan, serta foto bukti langsung di lokasi kebakaran. Data tersimpan otomatis di perangkat dan tersinkron saat internet kembali.",
    icon: Flame,
    highlights: [
      { label: "Mode kerja", value: "Offline-first", note: "Tersimpan lokal (IndexedDB) + auto-sync" },
      { label: "Bantuan isian", value: "Bantuan AI", note: "Ekstrak draf cepat dari uraian & foto" },
      { label: "Transparansi", value: "Alasan tercatat", note: "Kolom kosong dicatat sebagai keputusan" },
    ],
    chips: [
      { text: "Draf otomatis", tone: "info" },
      { text: "Foto bukti terkompresi", tone: "neutral" },
      { text: "Taksir cepat tersedia", tone: "notice" },
    ],
  },
  {
    id: "rumus",
    step: "02",
    label: "Rumus",
    role: "Metodologi Terbuka",
    title: "Setiap angka kerugian punya rumus dan rentang yang jelas",
    summary:
      "Bukan angka tebakan bulat. Nilai dihitung dari luas, kelas bangunan, depresiasi umur, serta pita kerusakan sehingga menghasilkan rentang minimum–tengah–maksimum dan estimasi aset diselamatkan.",
    icon: Calculator,
    highlights: [
      { label: "Nilai sebelum", value: "Luas × Harga/m²", note: "Disesuaikan faktor depresiasi umur" },
      { label: "Rentang rugi", value: "Min · Tengah · Maks", note: "Mengikuti pita tingkat kerusakan" },
      { label: "Aset selamat", value: "Sebelum − Rugi", note: "Dihitung otomatis per komponen" },
    ],
    chips: [
      { text: "Versi referensi terkunci", tone: "info" },
      { text: "Audit trail otomatis", tone: "success" },
      { text: "Kerugian tak langsung dipisah", tone: "neutral" },
    ],
  },
  {
    id: "validasi",
    step: "03",
    label: "Validasi",
    role: "Validator DPKP",
    title: "Tinjauan berjenjang hingga berkas ber-QR terverifikasi",
    summary:
      "Validator memeriksa basis penilaian dan menetapkan nilai final per komponen. Jika perlu perbaikan, catatan dikirim balik ke petugas; jika disetujui, berkas PDF resmi ber-QR dapat diterbitkan.",
    icon: ShieldCheck,
    highlights: [
      { label: "Alur status", value: "Diajukan → Final", note: "Pemisahan peran penilai & validator" },
      { label: "Revisi nilai", value: "Wajib beralasan", note: "Selisih nilai awal & final terekam" },
      { label: "Keaslian", value: "QR Verifikasi", note: "Dapat dicek publik lewat tautan resmi" },
    ],
    chips: [
      { text: "Diajukan", tone: "info" },
      { text: "Dikembalikan", tone: "notice" },
      { text: "Divalidasi", tone: "success" },
    ],
  },
  {
    id: "rekap",
    step: "04",
    label: "Rekap",
    role: "Pimpinan & Pengelola",
    title: "Grafik distribusi, tabel lengkap, dan ekspor CSV aman privasi",
    summary:
      "Pantau nilai final tervalidasi vs taksiran awal per bulan, kecamatan, jenis objek, dan penyebab. Ekspor CSV bekerja di tingkat kecamatan tanpa mengekspos alamat atau koordinat korban.",
    icon: BarChart3,
    highlights: [
      { label: "Visualisasi", value: "Grafik + Tabular", note: "Filter tahun, status, pencarian, & urut" },
      { label: "Kualitas data", value: "Pantau kelengkapan", note: "Deteksi angka bulat & selisih revisi" },
      { label: "Privasi", value: "Tingkat kecamatan", note: "Tanpa alamat jalan atau koordinat di CSV" },
    ],
    chips: [
      { text: "Nilai final terpisah", tone: "success" },
      { text: "Unduh CSV siap olah", tone: "info" },
      { text: "Ringkasan kelompok aset", tone: "neutral" },
    ],
  },
];

const QUICK_LINKS = [
  { href: "/kondisi-saat-ini", label: "Kondisi Saat Ini", desc: "Statistik historis bulanan", icon: BarChart3 },
  { href: "/metodologi", label: "Metodologi", desc: "Rumus & acuan penilaian", icon: Calculator },
  { href: "/panduan", label: "Panduan Petugas", desc: "Langkah pencatatan lapangan", icon: BookOpen },
  { href: "/kamus-data", label: "Kamus Data", desc: "Definisi tabel & atribut", icon: Database },
];

export function LoginShowcase() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STAGES.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [paused]);

  const stage = STAGES[activeIdx];
  const StageIcon = stage.icon;

  return (
    <section
      aria-label="Ringkasan alur kerja Ashledger"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden rounded-3xl border border-border/75 bg-surface/90 p-6 shadow-[var(--shadow-card)] sm:p-8"
    >
      {/* Subtle ambient glow matching Ashledger cobalt + gold palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-primary/14 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full bg-[var(--accent-gold)]/10 blur-3xl"
      />

      <div className="relative space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ClipboardCheck className="size-3.5" aria-hidden="true" />
            <span>DPKP Kota Surabaya · Ruang Kerja Penilaian</span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-muted">
            <WifiOff className="size-3.5 text-primary" aria-hidden="true" />
            <span>Siap offline & tersinkron otomatis</span>
          </div>
        </div>

        {/* Interactive stage selector tabs */}
        <div
          role="tablist"
          aria-label="Tahapan kerja Ashledger"
          className="grid grid-cols-2 gap-2 rounded-2xl border border-border/70 bg-background/60 p-1.5 sm:grid-cols-4"
        >
          {STAGES.map((item, idx) => {
            const active = idx === activeIdx;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveIdx(idx);
                  setPaused(true);
                }}
                className={`relative flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active ? "text-primary-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="login-showcase-pill"
                    transition={{ duration: 0.32, ease: LEDGER_EASE }}
                    className="absolute inset-0 rounded-xl bg-primary shadow-sm"
                  />
                ) : null}
                <Icon className="relative z-10 size-3.5 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Animated stage content */}
        <div className="min-h-[17.5rem]">
          <AnimatePresence mode="wait">
            <motion.div
              key={stage.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: LEDGER_EASE }}
              className="space-y-5"
            >
              <div className="flex items-start gap-3.5">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/12 text-primary">
                  <StageIcon className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="font-mono text-xs font-semibold text-primary">
                    TAHAP {stage.step} · {stage.role.toUpperCase()}
                  </p>
                  <h2 className="text-xl font-bold leading-snug tracking-[-0.02em] text-foreground sm:text-2xl">
                    {stage.title}
                  </h2>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-muted sm:text-base">{stage.summary}</p>

              <div className="grid gap-3 sm:grid-cols-3">
                {stage.highlights.map((h, i) => (
                  <motion.div
                    key={h.label}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.05 * i, ease: LEDGER_EASE }}
                    className="rounded-2xl border border-border/75 bg-background/65 p-3.5"
                  >
                    <p className="text-xs font-medium text-muted">{h.label}</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-foreground">{h.value}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{h.note}</p>
                  </motion.div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {stage.chips.map((c) => (
                  <Badge key={c.text} tone={c.tone}>
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    <span>{c.text}</span>
                  </Badge>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Public quick links */}
        <div className="border-t border-border/70 pt-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
            Informasi publik tanpa perlu masuk
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/55 px-3.5 py-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-elevated/60"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{item.label}</p>
                      <p className="truncate text-xs text-muted">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
