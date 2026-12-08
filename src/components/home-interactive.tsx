"use client";

import katex from "katex";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Lock,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
} from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { TINGKAT_LABEL } from "@/components/damage-picker";
import { HomeActions } from "@/components/home-actions";
import { LEDGER_EASE, Reveal, SpringNumber } from "@/components/motion";
import { Badge, Button, cn } from "@/components/ui";
import { buildingValueBefore, calcBuilding } from "@/lib/calc/building";
import { calcContents, contentsValueBefore } from "@/lib/calc/contents";
import { addRanges } from "@/lib/calc/range";
import {
  damageRange,
  depresiasiBpForAge,
  TINGKAT_ORDER,
  type ReferenceData,
} from "@/lib/calc/reference";
import { selamatOf } from "@/lib/calc/summary";
import type { TingkatKerusakan } from "@/lib/calc/types";
import { useActiveReference } from "@/lib/db/hooks";
import { formatNumber } from "@/lib/labels";
import { formatRupiah, formatRupiahRingkas } from "@/lib/money";

const SIM_LEVELS: TingkatKerusakan[] = ["terdampak", "ringan", "berat", "hancur"];
const AGE_PRESETS = [
  { label: "3 thn", umur: 3 },
  { label: "10 thn", umur: 10 },
  { label: "18 thn", umur: 18 },
  { label: "30 thn", umur: 30 },
];
const SAMPLE_CONTENTS = [
  { nama: "Perabot utama", jumlah: 4, nilaiPasarSatuan: 2_500_000 },
  { nama: "Peralatan kerja / elektronik", jumlah: 3, nilaiPasarSatuan: 3_000_000 },
];
const pct = (bp: number) => `${(bp / 100).toLocaleString("id-ID")}%`;

/**
 * Chapter 1: Monumental Swiss typographic opening.
 * No split SaaS widget, no duplicate calculator, no generic 4-card filler strip.
 */
export function HomeHero({
  periodeAwal,
  periodeAkhir,
  jumlahBulan,
  totalKejadian,
  totalTaksiran,
  jumlahBulat,
  totalBulanRound,
}: {
  periodeAwal: string;
  periodeAkhir: string;
  jumlahBulan: number;
  totalKejadian: number;
  totalTaksiran: number;
  jumlahBulat: number;
  totalBulanRound: number;
}) {
  const roundFractionHtml = katex.renderToString(
    `\\mathbf{\\dfrac{${Math.trunc(jumlahBulat)}}{${Math.trunc(totalBulanRound)}}}`,
    { throwOnError: false, displayMode: false },
  );

  return (
    <section className="space-y-10 pt-4 sm:pt-8 lg:space-y-14 lg:pt-12">
      {/* Monumental display headline */}
      <div className="max-w-6xl">
        <h1 className="text-[2.4rem] font-semibold leading-[1.03] tracking-[-0.04em] text-foreground sm:text-6xl lg:text-[4.5rem] xl:text-[5.25rem]">
          <span className="block overflow-hidden pb-1">
            <motion.span
              className="block"
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, ease: LEDGER_EASE }}
            >
              Penilaian dampak kebakaran
            </motion.span>
          </span>
          <span className="block overflow-hidden pb-1">
            <motion.span
              className="block text-[#fde047]"
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.08, ease: LEDGER_EASE }}
            >
              tercatat, terbuka, dan dapat diaudit.
            </motion.span>
          </span>
        </h1>
      </div>

      {/* Asymmetric editorial rule dividing mission/CTA from real Surabaya baseline ledger */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.16, ease: LEDGER_EASE }}
        className="grid gap-8 border-t border-border pt-8 lg:grid-cols-12 lg:gap-12"
      >
        <div className="space-y-6 lg:col-span-6">
          <p className="max-w-xl text-base leading-relaxed text-muted sm:text-lg xl:text-xl">
            Ashledger membantu petugas investigasi DPKP Kota Surabaya mencatat, menghitung dalam rentang terbuka, dan
            memvalidasi kerugian materiil secara objektif, sekaligus memberi dokumentasi resmi bagi warga terdampak.
          </p>
          <HomeActions align="left" tone="onDark" />
        </div>

        {/* Real Surabaya empirical summary (from getBaseline) */}
        <div className="flex flex-col justify-between gap-6 border-t border-border pt-6 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-mono text-xs text-muted">
              Data historis Surabaya · {periodeAwal}–{periodeAkhir} ({jumlahBulan} bln)
            </p>
            <Link
              href="/kondisi-saat-ini"
              className="group inline-flex items-center gap-1 font-mono text-xs font-medium text-primary hover:text-[#fde047]"
            >
              <span>Rincian</span>
              <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </Link>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div className="col-span-2 min-w-0 rounded-[3px] border border-primary/40 bg-surface/95 p-4">
              <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Taksiran agregat</dt>
              <dd className="mt-2 font-mono text-2xl font-semibold leading-none tabular-nums text-foreground sm:text-3xl">
                {formatRupiahRingkas(totalTaksiran)}
              </dd>
            </div>
            <div className="min-w-0 rounded-[3px] border border-border/85 bg-surface/95 p-4">
              <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Kejadian tercatat</dt>
              <dd className="mt-2 font-mono text-2xl font-semibold leading-none tabular-nums text-foreground sm:text-3xl">
                {formatNumber(totalKejadian)}
              </dd>
            </div>
            <div className="min-w-0 rounded-[3px] border border-notice-fg/35 bg-notice-bg/75 p-4">
              <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Kelipatan Rp500 rb</dt>
              <dd
                aria-label={`${formatNumber(jumlahBulat)} dari ${formatNumber(totalBulanRound)} bulan`}
                className="mt-2 text-[1.2rem] leading-none text-notice-fg sm:text-[1.35rem]"
                dangerouslySetInnerHTML={{ __html: roundFractionHtml }}
              />
            </div>
          </dl>
        </div>
      </motion.div>
    </section>
  );
}

/**
 * Chapter 2: One authoritative interactive valuation sheet powered by real calc modules.
 * Supports Bangunan-only and Bangunan + Isi modes, building age depreciation, construction class,
 * damage band selection, and clamped manual percentage override.
 */
export function ValuationSheet() {
  const reference: ReferenceData = useActiveReference();
  const [includeContents, setIncludeContents] = useState(false);
  const [luas, setLuas] = useState(80);
  const [umur, setUmur] = useState(10);
  const [kelasIdx, setKelasIdx] = useState(0);
  const [tingkat, setTingkat] = useState<TingkatKerusakan>("ringan");
  const [manualBp, setManualBp] = useState<number | null>(null);

  const kelas = reference.hargaSatuan[kelasIdx] ?? reference.hargaSatuan[0];
  const dep = depresiasiBpForAge(reference, umur) ?? 8000;
  if (!kelas) return null;

  const baseBand = damageRange(reference, tingkat);
  const activeManualBp =
    manualBp !== null && manualBp >= baseBand.min && manualBp <= baseBand.max ? manualBp : null;
  const band = damageRange(reference, tingkat, activeManualBp);
  const bandMeta = reference.kerusakan.find((k) => k.tingkat === tingkat);

  const building = calcBuilding({
    luasM2: luas,
    hargaPerM2: kelas.hargaPerM2,
    kerusakan: band,
    depresiasiBp: dep,
    kerusakanManual: activeManualBp !== null,
  });

  const contents = calcContents(
    SAMPLE_CONTENTS.map((item) => ({ ...item, kerusakan: band })),
  );

  const totalLoss = includeContents ? addRanges(building.nilai, contents.nilai) : building.nilai;
  const sebelumBangunan = buildingValueBefore(luas, kelas.hargaPerM2, dep);
  const sebelumIsi = contentsValueBefore(SAMPLE_CONTENTS);
  const totalSebelum = includeContents ? sebelumBangunan + sebelumIsi : sebelumBangunan;
  const totalSelamat = selamatOf(totalSebelum, totalLoss);

  const ratio = (v: number) => (totalSebelum > 0 ? Math.min(100, Math.max(0, (v / totalSebelum) * 100)) : 0);
  const minPct = ratio(totalLoss.min);
  const midPct = ratio(totalLoss.tengah);
  const maxPct = ratio(totalLoss.max);

  return (
    <Reveal>
      <section aria-labelledby="lembar-kalkulasi" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs text-primary">01 / LEMBAR KALKULASI INTERAKTIF</p>
            <h2 id="lembar-kalkulasi" className="text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
              Hasil berupa rentang, bukan satu angka tebakan.
            </h2>
          </div>

          {/* Mode toggle: Bangunan vs Bangunan + Isi */}
          <div className="flex overflow-hidden rounded-[3px] border border-border bg-surface" role="tablist" aria-label="Cakupan simulasi">
            {[
              { id: "bangunan", label: "Bangunan", value: false },
              { id: "semua", label: "Bangunan + Isi", value: true },
            ].map((tab) => {
              const active = includeContents === tab.value;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setIncludeContents(tab.value)}
                  className={cn(
                    "relative min-h-11 px-4 text-sm font-medium transition-colors",
                    active ? "bg-[#143088] text-foreground" : "text-muted hover:text-foreground",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="calc-mode-line"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#facc15]"
                    />
                  ) : null}
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-border overflow-hidden rounded-[3px] border border-border/85 bg-surface/95">
          {/* Output readout + full-width calibrated proportion ruler */}
          <div className="space-y-6 p-6 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
              <span className="font-mono text-xs uppercase tracking-[0.12em] text-primary">
                Hasil Estimasi
              </span>
              <Badge tone="info">{includeContents ? "Bangunan + Isi" : "Bangunan"}</Badge>
            </div>
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-6">
                <p className="font-mono text-xs text-muted">
                  PERKIRAAN KERUGIAN (NILAI TENGAH · {includeContents ? "BANGUNAN + ISI" : "BANGUNAN"})
                </p>
                <p className="mt-2 font-mono text-4xl font-semibold tracking-[-0.03em] tabular-nums text-foreground sm:text-5xl xl:text-[3.5rem]">
                  <SpringNumber value={totalLoss.tengah} format={formatRupiah} />
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4 lg:col-span-6 lg:border-t-0 lg:pt-0">
                <div>
                  <dt className="text-xs text-muted">Minimum</dt>
                  <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground sm:text-base">
                    <SpringNumber value={totalLoss.min} format={formatRupiahRingkas} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Maksimum</dt>
                  <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground sm:text-base">
                    <SpringNumber value={totalLoss.max} format={formatRupiahRingkas} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Nilai sebelum</dt>
                  <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground sm:text-base">
                    <SpringNumber value={totalSebelum} format={formatRupiahRingkas} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Diselamatkan</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#fde047] sm:text-base">
                    <SpringNumber value={totalSelamat.tengah} format={formatRupiahRingkas} />
                  </dd>
                </div>
              </dl>
            </div>

            {/* Full-width proportion ruler */}
            <div className="space-y-2">
              <div className="relative h-3 w-full bg-[#091b54]">
                <motion.div
                  className="absolute inset-y-0 left-0 bg-[#7ca4ff]/35"
                  animate={{ width: `${minPct}%` }}
                  transition={{ type: "spring", stiffness: 260, damping: 28 }}
                />
                <motion.div
                  className="absolute inset-y-0 bg-[#facc15]/55"
                  animate={{ left: `${minPct}%`, width: `${Math.max(2, maxPct - minPct)}%` }}
                  transition={{ type: "spring", stiffness: 260, damping: 28 }}
                />
                <motion.div
                  className="absolute -top-1 -bottom-1 w-[3px] -translate-x-1/2 bg-[#facc15]"
                  animate={{ left: `${midPct}%` }}
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted">
                <span>0% · Kerugian terhadap nilai sebelum kejadian</span>
                <span>
                  Pita {TINGKAT_LABEL[tingkat]} ({pct(baseBand.min)}–{pct(baseBand.max)}) · Kerja {pct(band.tengah)}
                </span>
                <span>100%</span>
              </div>
            </div>

            {includeContents ? (
              <dl className="grid grid-cols-1 gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">Subtotal bangunan ({luas} m²)</dt>
                  <dd className="font-mono font-medium tabular-nums text-foreground">
                    <SpringNumber value={building.nilai.tengah} format={formatRupiah} />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">Subtotal isi (2 jenis contoh)</dt>
                  <dd className="font-mono font-medium tabular-nums text-foreground">
                    <SpringNumber value={contents.nilai.tengah} format={formatRupiah} />
                  </dd>
                </div>
              </dl>
            ) : null}
          </div>

          {/* 3-column precision controls */}
          <div className="bg-[#0b2060]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-6 py-3 sm:px-7">
              <span className="font-mono text-xs uppercase tracking-[0.12em] text-muted">
                Parameter Masukan
              </span>
              <span className="text-xs text-muted">Ubah pita kerusakan, luas, umur, atau kelas konstruksi</span>
            </div>
            <div className="grid divide-y divide-border lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {/* Control 1: Damage band */}
            <div className="space-y-3 p-6 sm:p-7">
              <span className="block font-mono text-xs text-muted">01 · PITA KERUSAKAN</span>
              <div className="grid grid-cols-2 divide-x divide-y divide-border border border-border">
                {SIM_LEVELS.map((t) => {
                  const k = reference.kerusakan.find((x) => x.tingkat === t);
                  const active = tingkat === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTingkat(t);
                        setManualBp(null);
                      }}
                      className={cn(
                        "relative min-h-13 px-3.5 py-2.5 text-left transition-colors",
                        active ? "bg-[#163699] text-foreground" : "bg-[#091b54]/70 text-muted hover:text-foreground",
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="sheet-band-bar"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          className="absolute inset-y-0 left-0 w-[3px] bg-[#facc15]"
                        />
                      ) : null}
                      <span className="block text-sm font-semibold text-foreground">{TINGKAT_LABEL[t]}</span>
                      {k ? (
                        <span className="block font-mono text-xs tabular-nums text-muted">
                          {pct(k.min)}–{pct(k.max)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {bandMeta ? <p className="text-xs leading-relaxed text-muted">{bandMeta.deskripsi}</p> : null}
            </div>

            {/* Control 2: Area & Age depreciation */}
            <div className="space-y-5 p-6 sm:p-7">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="sheet-luas" className="font-mono text-xs text-muted">
                    02 · LUAS TERDAMPAK
                  </label>
                  <span className="font-mono text-sm font-semibold tabular-nums text-foreground">{luas} m²</span>
                </div>
                <input
                  id="sheet-luas"
                  type="range"
                  min={18}
                  max={250}
                  step={2}
                  value={luas}
                  onChange={(e) => setLuas(Number(e.target.value))}
                  className="ledger-slider w-full cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-xs text-muted">UMUR BANGUNAN (DEPRESIASI)</span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-primary">{pct(dep)}</span>
                </div>
                <div className="grid grid-cols-4 divide-x divide-border border border-border">
                  {AGE_PRESETS.map((item) => {
                    const active = umur === item.umur;
                    return (
                      <button
                        key={item.umur}
                        type="button"
                        onClick={() => setUmur(item.umur)}
                        className={cn(
                          "min-h-10 font-mono text-xs font-medium transition-colors",
                          active
                            ? "bg-[#facc15] text-[#071440]"
                            : "bg-[#091b54]/70 text-muted hover:text-foreground",
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Control 3: Construction class & manual override */}
            <div className="space-y-5 p-6 sm:p-7">
              {reference.hargaSatuan.length > 1 ? (
                <div className="space-y-2">
                  <span className="block font-mono text-xs text-muted">03 · KELAS KONSTRUKSI</span>
                  <div className="divide-y divide-border border border-border">
                    {reference.hargaSatuan.slice(0, 3).map((h, idx) => {
                      const active = idx === kelasIdx;
                      return (
                        <button
                          key={h.kelas}
                          type="button"
                          onClick={() => setKelasIdx(idx)}
                          className={cn(
                            "flex min-h-10 w-full items-center justify-between gap-2 px-3.5 text-left text-xs transition-colors sm:text-sm",
                            active
                              ? "bg-[#163699] font-semibold text-foreground"
                              : "bg-[#091b54]/70 text-muted hover:text-foreground",
                          )}
                        >
                          <span className="truncate">{h.kelas}</span>
                          <span className="font-mono text-xs tabular-nums">{formatRupiahRingkas(h.hargaPerM2)}/m²</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sheet-persen" className="font-mono text-muted">
                    PERSEN MANUAL DALAM PITA
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold tabular-nums text-[#fde047]">{pct(band.tengah)}</span>
                    {activeManualBp !== null ? (
                      <button
                        type="button"
                        onClick={() => setManualBp(null)}
                        className="min-h-7 cursor-pointer rounded-[2px] px-1.5 text-muted underline underline-offset-2 transition-colors hover:bg-surface hover:text-foreground"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>
                <input
                  id="sheet-persen"
                  type="range"
                  min={baseBand.min}
                  max={baseBand.max}
                  step={100}
                  value={band.tengah}
                  onChange={(e) => setManualBp(Number(e.target.value))}
                  className="ledger-slider w-full cursor-pointer"
                />
              </div>
            </div>
            </div>
          </div>

          {/* Open formula trace bar */}
          {building.rincian[0] ? (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#071440] px-6 py-4 font-mono text-xs text-muted sm:px-8">
              <span>Rumus bangunan: {building.rincian[0].rumus}</span>
              <Link href="/metodologi" className="font-medium text-primary hover:text-[#fde047]">
                Buka seluruh rumus →
              </Link>
            </div>
          ) : null}
        </div>
      </section>
    </Reveal>
  );
}

export interface StoryChapter {
  kode: string;
  labelPendek: string;
  judul: string;
  isi: string;
  href: string;
  tautan: string;
}

/**
 * Real system diagrams (no fake app screenshots or invented case addresses).
 */
function SystemDiagram({ index }: { index: number }) {
  const reference = useActiveReference();
  const [offlineMode, setOfflineMode] = useState(true);
  const [selectedBand, setSelectedBand] = useState<TingkatKerusakan>("ringan");

  if (index === 0) {
    return (
      <div className="flex h-full flex-col justify-between divide-y divide-border border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 sm:px-8">
          <div className="flex items-center gap-2.5 font-mono text-xs font-medium text-foreground sm:text-sm">
            {offlineMode ? (
              <WifiOff className="size-4 text-[#fde047]" aria-hidden="true" />
            ) : (
              <Wifi className="size-4 text-primary" aria-hidden="true" />
            )}
            <span>ARSITEKTUR PENYIMPANAN · {offlineMode ? "LURING" : "DARING"}</span>
          </div>
          <button
            type="button"
            onClick={() => setOfflineMode((v) => !v)}
            className="min-h-9 border border-border bg-background px-3.5 font-mono text-xs font-medium text-foreground transition-colors hover:border-[#facc15]"
          >
            {offlineMode ? "Simulasikan sinyal pulih" : "Simulasikan tanpa sinyal"}
          </button>
        </div>

        {/* 3-node live data flow diagram */}
        <div className="flex flex-1 flex-col justify-center gap-8 p-6 sm:p-8 lg:p-10">
          <div className="grid items-stretch gap-4 sm:grid-cols-3">
            <div className="border border-primary/50 bg-[#091b54] p-5">
              <p className="font-mono text-xs text-primary">01 · PERANGKAT</p>
              <p className="mt-2 text-base font-semibold text-foreground">IndexedDB (Dexie)</p>
              <p className="mt-1.5 text-sm text-muted">
                Setiap isian dan foto tersimpan otomatis tiap 400 ms tanpa koneksi.
              </p>
            </div>
            <div
              className={cn(
                "border p-5 transition-colors",
                offlineMode ? "border-[#facc15] bg-[#292007]/60" : "border-primary/50 bg-[#091b54]",
              )}
            >
              <p className={cn("font-mono text-xs", offlineMode ? "text-[#fde047]" : "text-primary")}>
                02 · ANTREAN OUTBOX
              </p>
              <p className="mt-2 text-base font-semibold text-foreground">
                {offlineMode ? "Menahan perubahan lokal" : "Mengirim antrean otomatis"}
              </p>
              <p className="mt-1.5 text-sm text-muted">
                {offlineMode
                  ? "Data aman di perangkat sampai sinyal seluler kembali tersedia."
                  : "Sinkronisasi latar berjalan tanpa mengganggu pengisian."}
              </p>
            </div>
            <div
              className={cn(
                "border p-5 transition-colors",
                offlineMode ? "border-border bg-[#091b54]/40 opacity-65" : "border-primary bg-[#143088]",
              )}
            >
              <p className="font-mono text-xs text-primary">03 · SERVER DPKP</p>
              <p className="mt-2 text-base font-semibold text-foreground">Basis Data &amp; RLS</p>
              <p className="mt-1.5 text-sm text-muted">
                {offlineMode ? "Menunggu koneksi kembali." : "Tercatat dan siap ditinjau validator."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-y divide-border border border-border font-mono text-xs sm:grid-cols-4 sm:divide-y-0">
            {["1. Kejadian", "2. Aset terdampak", "3. Tingkat kerusakan", "4. Hasil & basis"].map((step) => (
              <div key={step} className="bg-[#091b54]/60 px-3 py-3 text-center text-muted">
                {step}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (index === 1) {
    const activeMeta = reference.kerusakan.find((x) => x.tingkat === selectedBand);
    return (
      <div className="flex h-full flex-col justify-between divide-y divide-border border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-5 sm:px-8">
          <span className="font-mono text-xs font-medium text-foreground sm:text-sm">
            SPEKTRUM 5 PITA KERUSAKAN NYATA
          </span>
          <span className="font-mono text-xs text-[#fde047]">0% sampai 100%</span>
        </div>

        {/* Real 5-band spectrum from active reference data */}
        <div className="flex flex-1 flex-col justify-center gap-6 p-6 sm:p-8">
          <div className="divide-y divide-border border border-border">
            {TINGKAT_ORDER.map((t) => {
              const k = reference.kerusakan.find((x) => x.tingkat === t);
              if (!k) return null;
              const isSelected = selectedBand === t;
              const minP = k.min / 100;
              const midP = k.tengah / 100;
              const maxP = k.max / 100;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedBand(t)}
                  className={cn(
                    "grid w-full grid-cols-12 items-center gap-3 px-4 py-3.5 text-left transition-colors",
                    isSelected ? "bg-[#163699]" : "bg-[#091b54]/65 hover:bg-[#112872]",
                  )}
                >
                  <span className="col-span-4 text-sm font-semibold text-foreground sm:col-span-3">
                    {TINGKAT_LABEL[t]}
                  </span>
                  <div className="col-span-5 sm:col-span-6">
                    <div className="relative h-2.5 w-full bg-[#071440]">
                      <div
                        style={{ left: `${minP}%`, width: `${Math.max(1.5, maxP - minP)}%` }}
                        className={cn(
                          "absolute inset-y-0",
                          isSelected ? "bg-[#facc15]/65" : "bg-[#7ca4ff]/55",
                        )}
                      />
                      <span
                        style={{ left: `${midP}%` }}
                        className="absolute -top-0.5 -bottom-0.5 w-[2px] -translate-x-1/2 bg-white"
                      />
                    </div>
                  </div>
                  <span className="col-span-3 text-right font-mono text-xs tabular-nums text-muted">
                    {k.min === k.max ? pct(k.min) : `${pct(k.min)}–${pct(k.max)}`}
                  </span>
                </button>
              );
            })}
          </div>

          {activeMeta ? (
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-4 text-sm">
              <p className="text-foreground">
                <strong className="font-semibold text-[#fde047]">{TINGKAT_LABEL[selectedBand]}:</strong>{" "}
                <span className="text-muted">{activeMeta.deskripsi}</span>
              </p>
              <span className="font-mono text-xs text-primary">
                Tengah bawaan {pct(activeMeta.tengah)}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (index === 2) {
    return (
      <div className="flex h-full flex-col justify-between divide-y divide-border border border-border bg-surface">
        <div className="flex items-center justify-between gap-2 px-6 py-5 sm:px-8">
          <span className="font-mono text-xs font-medium text-foreground sm:text-sm">
            ATURAN DATA KOSONG &amp; SYARAT PENUTUPAN
          </span>
          <span className="font-mono text-xs text-muted">SKEMA TERVERIFIKASI</span>
        </div>

        <div className="grid flex-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <p className="font-mono text-xs text-muted">POLA LAMA (AMBIGU)</p>
            <p className="mt-4 font-mono text-4xl font-semibold text-muted/60 line-through sm:text-5xl">Rp0</p>
            <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
              Tidak membedakan apakah komponen memang tidak mengalami kerusakan atau belum sempat didata di lapangan.
            </p>
          </div>
          <div className="flex flex-col justify-center bg-[#122d82] p-6 sm:p-8 lg:p-10">
            <p className="font-mono text-xs text-[#fde047]">KEPUTUSAN EKSPLISIT ASHLEDGER</p>
            <p className="mt-4 font-mono text-2xl font-semibold text-foreground sm:text-3xl">TIDAK DITAKSIR</p>
            <p className="mt-4 text-sm leading-relaxed text-foreground/90 sm:text-base">
              Wajib disertai alasan tertulis, dipisahkan dari total kerugian, dan tidak pernah dianggap nol di rekap.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-border bg-[#091b54] text-xs font-medium text-foreground sm:grid-cols-4 sm:divide-y-0 sm:text-sm">
          {["Jam kejadian", "Koordinat", "Luas terdampak", "Penyebab / alasan"].map((label) => (
            <span key={label} className="inline-flex items-center gap-2 px-4 py-4">
              <Check className="size-4 shrink-0 text-[#fde047]" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between divide-y divide-border border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-5 sm:px-8">
        <span className="font-mono text-xs font-medium text-foreground sm:text-sm">
          MESIN STATUS &amp; PEMISAHAN PERAN DATABASE
        </span>
        <span className="font-mono text-xs text-[#fde047]">PENILAI ≠ VALIDATOR</span>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-8 p-6 sm:p-8 lg:p-10">
        {/* Exact StatusKejadian state machine */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { kode: "01", nama: "Draft", peran: "Petugas" },
            { kode: "02", nama: "Diajukan", peran: "Petugas" },
            { kode: "03", nama: "Divalidasi", peran: "Validator" },
            { kode: "04", nama: "Ditutup", peran: "Terkunci", locked: true },
          ].map((s) => (
            <div
              key={s.kode}
              className={cn(
                "border p-4",
                s.locked ? "border-[#facc15] bg-[#facc15] text-[#071440]" : "border-border bg-[#091b54]",
              )}
            >
              <span className={cn("font-mono text-xs", s.locked ? "text-[#071440]/75" : "text-primary")}>
                {s.kode}
              </span>
              <p className="mt-1.5 flex items-center gap-1.5 text-base font-semibold">
                {s.locked ? <Lock className="size-4" aria-hidden="true" /> : null}
                <span>{s.nama}</span>
              </p>
              <p className={cn("mt-1 font-mono text-xs", s.locked ? "text-[#071440]/80" : "text-muted")}>
                {s.peran}
              </p>
            </div>
          ))}
        </div>

        <dl className="grid gap-4 border-t border-border pt-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-mono text-xs text-primary">PENGEMBALIAN KE PETUGAS</dt>
            <dd className="mt-1.5 text-muted">
              Status <span className="font-mono text-foreground">dikembalikan</span> wajib menyertakan komentar validator sebelum petugas memperbaiki data.
            </dd>
          </div>
          <div>
            <dt className="font-mono text-xs text-primary">JEJAK AUDIT PERMANEN</dt>
            <dd className="mt-1.5 text-muted">
              Setiap revisi nilai menyimpan pelaku, waktu, nilai awal → final, alasan revisi, dan versi referensi yang berlaku.
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/**
 * Chapter 3: Editorial Sticky-Center Scroll Story (desktop) + crisp touch index (mobile).
 */
export function SystemStory({ chapters }: { chapters: StoryChapter[] }) {
  const runwayRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    mass: 0.4,
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const next = Math.min(chapters.length - 1, Math.max(0, Math.floor(latest * chapters.length)));
    setActive((prev) => (prev === next ? prev : next));
  });

  const jumpToChapter = (idx: number) => {
    setActive(idx);
    const el = runwayRef.current;
    if (!el || window.innerWidth < 1024) return;
    const rect = el.getBoundingClientRect();
    const scrollable = el.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return;
    const targetProgress = (idx + 0.5) / chapters.length;
    const rawTop = window.scrollY + rect.top + scrollable * targetProgress;
    // Snap jump distance to an exact multiple of the 48px background grid so grid lines never jitter on click.
    const GRID = 48;
    const snappedTop = window.scrollY + Math.round((rawTop - window.scrollY) / GRID) * GRID;
    const minTop = window.scrollY + rect.top;
    const maxTop = minTop + scrollable;
    const top = Math.min(maxTop, Math.max(minTop, snappedTop));
    window.scrollTo({ top, behavior: "instant" });
  };

  const chapter = chapters[active] ?? chapters[0];

  return (
    <section id="cara-kerja" aria-labelledby="cara-kerja-judul">
      {/* Desktop: Sticky-center runway */}
      <div ref={runwayRef} className="relative hidden lg:block lg:h-[290vh]">
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center">
          <div className="grid w-full items-stretch gap-10 xl:gap-14 lg:grid-cols-12">
            {/* Left 4 columns: editorial index + gold filling progress spine */}
            <div className="flex flex-col justify-between gap-8 lg:col-span-4">
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <p className="font-mono text-xs text-primary">02 / MEKANISME SISTEM</p>
                  <h2 id="cara-kerja-judul" className="text-3xl font-semibold tracking-[-0.03em] text-foreground xl:text-4xl">
                    Empat aturan kerja.
                  </h2>
                </div>

                <div className="relative pl-6">
                  <div aria-hidden="true" className="absolute top-1 bottom-1 left-0 w-[2px] bg-border">
                    <motion.div
                      style={{ scaleY: smoothProgress }}
                      className="h-full w-full origin-top bg-[#facc15] will-change-transform"
                    />
                  </div>

                  <ol className="divide-y divide-border/70">
                    {chapters.map((c, idx) => {
                      const isCurrent = idx === active;
                      return (
                        <li key={c.kode} className="py-3 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            onClick={() => jumpToChapter(idx)}
                            aria-current={isCurrent ? "step" : undefined}
                            className="group flex w-full items-baseline gap-3.5 py-1 text-left"
                          >
                            <span
                              className={cn(
                                "font-mono text-xs tabular-nums transition-colors",
                                isCurrent ? "font-semibold text-[#fde047]" : "text-muted group-hover:text-foreground",
                              )}
                            >
                              {c.kode}
                            </span>
                            <span
                              className={cn(
                                "text-base tracking-[-0.015em] transition-colors xl:text-lg",
                                isCurrent
                                  ? "font-semibold text-foreground"
                                  : "font-medium text-muted group-hover:text-foreground",
                              )}
                            >
                              {c.judul}
                            </span>
                          </button>
                          <AnimatePresence initial={false}>
                            {isCurrent ? (
                              <motion.div
                                key={c.kode}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.26, ease: LEDGER_EASE }}
                                className="overflow-hidden pl-7"
                              >
                                <p className="pt-1.5 pb-2 text-sm leading-relaxed text-muted">{c.isi}</p>
                                <Link
                                  href={c.href}
                                  className="group inline-flex min-h-9 items-center gap-1 font-mono text-xs font-semibold text-[#fde047]"
                                >
                                  <span>{c.tautan}</span>
                                  <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                                </Link>
                              </motion.div>
                            ) : null}
                          </AnimatePresence>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>

              <p className="font-mono text-xs text-muted">
                TAHAP 0{active + 1} / 0{chapters.length} · GULIR ATAU PILIH INDEKS
              </p>
            </div>

            {/* Right 8 columns: Oversized real-system diagram plate */}
            <div className="min-h-[470px] xl:min-h-[520px] lg:col-span-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: LEDGER_EASE }}
                  className="h-full"
                >
                  <SystemDiagram index={active} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet (< lg): Clean touch index */}
      <div className="space-y-5 lg:hidden">
        <div className="space-y-1">
          <p className="font-mono text-xs text-primary">02 / MEKANISME SISTEM</p>
          <h2 className="text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
            Empat aturan kerja.
          </h2>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-border border border-border bg-surface sm:grid-cols-4 sm:divide-y-0">
          {chapters.map((c, idx) => {
            const isCurrent = idx === active;
            return (
              <button
                key={c.kode}
                type="button"
                onClick={() => setActive(idx)}
                className={cn(
                  "relative min-h-12 px-3.5 text-left text-sm font-medium transition-colors",
                  isCurrent ? "bg-[#163699] text-foreground" : "text-muted hover:text-foreground",
                )}
              >
                {isCurrent ? (
                  <motion.span
                    layoutId="mobile-story-line"
                    transition={{ type: "spring", stiffness: 400, damping: 34 }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#facc15]"
                  />
                ) : null}
                <span className="font-mono text-xs text-primary">{c.kode}</span>{" "}
                <span>{c.labelPendek}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: LEDGER_EASE }}
            className="space-y-4"
          >
            <div className="border border-border bg-surface p-5">
              <h3 className="text-lg font-semibold text-foreground">{chapter.judul}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{chapter.isi}</p>
              <Link
                href={chapter.href}
                className="mt-2 inline-flex min-h-10 items-center gap-1 font-mono text-xs font-semibold text-[#fde047]"
              >
                <span>{chapter.tautan}</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <SystemDiagram index={active} />
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={active === 0}
            onClick={() => setActive((n) => Math.max(0, n - 1))}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Sebelumnya</span>
          </Button>
          <span className="font-mono text-xs tabular-nums text-muted">
            {active + 1} / {chapters.length}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={active === chapters.length - 1}
            onClick={() => setActive((n) => Math.min(chapters.length - 1, n + 1))}
          >
            <span>Berikutnya</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}

export interface BaselineMonthPoint {
  key: string;
  shortLabel: string;
  fullLabel: string;
  kejadian: number;
  luasBangunan: number;
  taksiran: number;
  bulat500rb: boolean;
}

/**
 * Chapter 4A: Interactive monthly histogram of real Surabaya fire estimates.
 */
export function BaselineChartSection({
  periodeAwal,
  periodeAkhir,
  jumlahBulan,
  persenNonBangunan,
  months,
}: {
  periodeAwal: string;
  periodeAkhir: string;
  jumlahBulan: number;
  persenNonBangunan: number;
  months: BaselineMonthPoint[];
}) {
  const [selectedIdx, setSelectedIdx] = useState(Math.max(0, months.length - 1));
  const maxTaksiran = Math.max(1, ...months.map((m) => m.taksiran));
  const active = months[selectedIdx] ?? months[0];

  if (months.length === 0 || !active) return null;

  return (
    <Reveal>
      <section aria-labelledby="konteks-data" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs text-primary">03 / DATA HISTORIS SURABAYA</p>
            <h2 id="konteks-data" className="text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
              Pola taksiran bulanan ({periodeAwal}–{periodeAkhir})
            </h2>
          </div>
          <Link
            href="/kondisi-saat-ini"
            className="group inline-flex min-h-10 items-center gap-1 font-mono text-xs font-semibold text-primary hover:text-[#fde047]"
          >
            <span>Buka statistik lengkap ({jumlahBulan} bulan)</span>
            <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="rounded-[3px] border border-border/85 bg-surface/95 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-lg font-semibold text-foreground">{active.fullLabel}</span>
                {active.bulat500rb ? (
                  <Badge tone="notice">Kelipatan Rp500 rb</Badge>
                ) : (
                  <Badge tone="info">Non-kelipatan</Badge>
                )}
              </div>
              <p className="text-sm text-muted sm:text-base">
                <span className="font-mono font-semibold tabular-nums text-[#fde047]">
                  {formatRupiah(active.taksiran)}
                </span>{" "}
                · {formatNumber(active.kejadian)} kejadian · {formatNumber(active.luasBangunan)} m²
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 font-mono text-xs text-muted">
              <span className="inline-flex items-center gap-2">
                <span className="size-2.5 bg-[#facc15]" aria-hidden="true" />
                Kelipatan Rp500 rb
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="size-2.5 bg-[#7ca4ff]" aria-hidden="true" />
                Non-kelipatan
              </span>
            </div>
          </div>

          <div className="no-scrollbar -mx-2 mt-7 overflow-x-auto px-2 pb-1">
            <div
              role="group"
              aria-label="Grafik interaktif taksiran kerugian bulanan"
              className="flex h-48 min-w-[34rem] items-end gap-1.5 sm:h-56 sm:min-w-0"
            >
              {months.map((m, idx) => {
                const heightPct = Math.max(8, Math.round((m.taksiran / maxTaksiran) * 100));
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-label={`${m.fullLabel}: ${formatRupiah(m.taksiran)}, ${m.kejadian} kejadian`}
                    aria-pressed={isSelected}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onFocus={() => setSelectedIdx(idx)}
                    onClick={() => setSelectedIdx(idx)}
                    className="group flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                  >
                    <motion.span
                      initial={{ scaleY: 0 }}
                      whileInView={{ scaleY: 1 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{
                        duration: 0.45,
                        delay: Math.min(idx * 0.012, 0.3),
                        ease: LEDGER_EASE,
                      }}
                      style={{ height: `${heightPct}%` }}
                      className={cn(
                        "w-full origin-bottom transition-opacity duration-150",
                        m.bulat500rb ? "bg-[#facc15]" : "bg-[#7ca4ff]",
                        isSelected ? "opacity-100" : "opacity-45 group-hover:opacity-85",
                      )}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 font-mono text-xs text-muted">
            <span>{months[0]?.shortLabel} sampai {months[months.length - 1]?.shortLabel}</span>
            <span>{formatNumber(persenNonBangunan, 1)}% kejadian tercatat non-bangunan</span>
          </div>
        </div>
      </section>
    </Reveal>
  );
}

const DIRECTORY_ITEMS = [
  {
    kode: "01",
    href: "/metodologi",
    judul: "Metodologi penilaian",
    isi: "Rumus terbuka bangunan, isi bangunan, faktor depresiasi umur, dan contoh hitungan langkah demi langkah.",
  },
  {
    kode: "02",
    href: "/panduan",
    judul: "Panduan petugas lapangan",
    isi: "Urutan kerja di lokasi kejadian, cara memilih pita kerusakan tanpa latar teknik sipil, dan prosedur saat sinyal buruk.",
  },
  {
    kode: "03",
    href: "/kamus-data",
    judul: "Kamus data terverifikasi",
    isi: "Arti setiap kolom pencatatan yang dicocokkan otomatis dengan skema database Ashledger.",
  },
  {
    kode: "04",
    href: "/kondisi-saat-ini",
    judul: "Kondisi saat ini",
    isi: "Statistik historis kebakaran Kota Surabaya, komposisi objek, penyebab, dan rincian per bulan.",
  },
];

/**
 * Chapter 4B: Swiss editorial horizontal directory (replaces the cliché 4-column SaaS card grid).
 */
export function EditorialDirectory() {
  return (
    <Reveal>
      <section aria-labelledby="indeks-dokumen" className="space-y-6">
        <div className="space-y-1">
          <p className="font-mono text-xs text-primary">04 / ARSIP &amp; REFERENSI TERBUKA</p>
          <h2 id="indeks-dokumen" className="text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
            Dokumentasi yang dapat diperiksa publik
          </h2>
        </div>

        <ul className="divide-y divide-border border-y border-border">
          {DIRECTORY_ITEMS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="group grid grid-cols-12 items-baseline gap-4 px-2 py-5 transition-colors duration-150 hover:bg-surface sm:px-4 sm:py-6"
              >
                <span className="col-span-2 font-mono text-xs text-primary sm:col-span-1">
                  {item.kode}
                </span>
                <span className="col-span-9 text-lg font-semibold tracking-[-0.015em] text-foreground sm:col-span-4 sm:text-xl">
                  {item.judul}
                </span>
                <span className="col-span-10 col-start-3 text-sm leading-relaxed text-muted sm:col-span-6 sm:col-start-auto sm:text-base">
                  {item.isi}
                </span>
                <span className="col-span-1 flex justify-end text-muted transition-colors group-hover:text-[#fde047]">
                  <ArrowUpRight
                    className="size-5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  );
}
