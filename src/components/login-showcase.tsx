"use client";

import { BarChart3, Calculator, Flame, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { LEDGER_EASE } from "@/components/motion";

const PILLARS = [
  {
    id: "lapangan",
    step: "01",
    label: "Lapangan",
    icon: Flame,
    metric: "Offline-first · Auto-sync",
    detail: "Catat kejadian, luas terdampak, komponen aset, dan foto bukti langsung di lokasi meski tanpa sinyal.",
  },
  {
    id: "rumus",
    step: "02",
    label: "Rumus",
    icon: Calculator,
    metric: "Rentang Min · Tengah · Maks",
    detail: "Dihitung transparan dari harga satuan, depresiasi umur, dan pita kerusakan—bukan angka tebakan bulat.",
  },
  {
    id: "validasi",
    step: "03",
    label: "Validasi",
    icon: ShieldCheck,
    metric: "Nilai Final · Berkas QR",
    detail: "Tinjauan berjenjang oleh validator dengan catatan revisi tercatat hingga berkas terverifikasi ber-QR.",
  },
  {
    id: "rekap",
    step: "04",
    label: "Rekap",
    icon: BarChart3,
    metric: "Grafik · Tabular · CSV Aman",
    detail: "Pantau distribusi kerugian per bulan, kecamatan, dan objek tanpa mengekspos alamat atau koordinat korban.",
  },
] as const;

export function LoginShowcase() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % PILLARS.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [paused]);

  const current = PILLARS[activeIdx];
  const CurrentIcon = current.icon;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative flex h-full flex-col justify-between overflow-hidden bg-surface-elevated/45 p-8 sm:p-10 lg:p-12"
    >
      {/* Subtle architectural dot pattern + ambient cobalt/gold glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 size-80 rounded-full bg-primary/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-28 size-72 rounded-full bg-[var(--accent-gold)]/12 blur-3xl"
      />

      {/* Brand mark */}
      <div className="relative flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#facc15] text-[#071440] shadow-sm"
        >
          <Image src="/logo-mark.png" alt="" width={24} height={24} className="size-6 object-contain" priority />
        </span>
        <div className="leading-tight">
          <span className="block text-base font-semibold tracking-[-0.02em] text-foreground">Ashledger</span>
          <span className="block font-mono text-[11px] text-muted">DPKP Kota Surabaya</span>
        </div>
      </div>

      {/* Editorial headline */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: LEDGER_EASE }}
        className="relative my-10 space-y-4 lg:my-0"
      >
        <h1 className="text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-4xl lg:text-[2.6rem]">
          Satu ruang kerja terukur untuk investigasi kerugian.
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-muted sm:text-base">
          Catat kejadian di lapangan, hitung taksiran dengan rumus terbuka, dan selesaikan validasi berjenjang dalam
          satu tempat.
        </p>
      </motion.div>

      {/* Compact interactive pillar strip */}
      <div className="relative space-y-3">
        <div
          role="tablist"
          aria-label="Keunggulan ruang kerja Ashledger"
          className="flex flex-wrap gap-1.5"
        >
          {PILLARS.map((p, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveIdx(idx);
                  setPaused(true);
                }}
                className={`relative cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? "text-primary-foreground" : "bg-background/50 text-muted hover:text-foreground"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="masuk-pillar-pill"
                    transition={{ duration: 0.28, ease: LEDGER_EASE }}
                    className="absolute inset-0 rounded-full bg-primary"
                  />
                ) : null}
                <span className="relative z-10 font-mono text-[11px] opacity-80">{p.step}</span>{" "}
                <span className="relative z-10">{p.label}</span>
              </button>
            );
          })}
        </div>

        <div className="min-h-[5.5rem] rounded-2xl border border-border/70 bg-background/60 p-3.5 backdrop-blur-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: LEDGER_EASE }}
              className="flex items-start gap-3"
            >
              <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <CurrentIcon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="font-mono text-xs font-semibold text-foreground">{current.metric}</p>
                <p className="text-xs leading-relaxed text-muted">{current.detail}</p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
