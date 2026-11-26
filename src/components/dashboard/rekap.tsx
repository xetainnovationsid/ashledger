"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { rekap, rekapCsv, type Bucket } from "@/lib/calc/dashboard";
import { KELOMPOK_LABEL, KELOMPOK_ORDER } from "@/lib/calc/summary";
import { db } from "@/lib/db/local";
import { toFacts } from "@/lib/facts";
import { BULAN_LABEL, formatNumber, jenisLabel, penyebabLabel } from "@/lib/labels";
import { formatRupiah, formatRupiahRingkas } from "@/lib/money";

// Calm, colour-blind-safe pair with enough contrast on white: validated final vs initial estimate.
const FINAL = "#2b5876";
const AWAL = "#b08a3e";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
    </div>
  );
}

function BucketChart({ title, data, label, layout = "horizontal" }: {
  title: string; data: Bucket[]; label: (k: string) => string; layout?: "horizontal" | "vertical";
}) {
  const rows = data.map((b) => ({ nama: label(b.kunci), final: b.final, belumFinal: b.belumFinal, jumlah: b.jumlah }));
  const vertical = layout === "vertical";
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="text-muted">Belum ada data.</p> : (
        <>
          <div role="img" aria-label={`Grafik ${title}`} style={{ height: vertical ? Math.max(180, rows.length * 38) : 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout={layout} margin={{ left: vertical ? 24 : 0, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d9d6cf" />
                {vertical ? (
                  <>
                    <XAxis type="number" tickFormatter={formatRupiahRingkas} tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="nama" width={110} tick={{ fontSize: 12 }} />
                  </>
                ) : (
                  <>
                    <XAxis dataKey="nama" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={formatRupiahRingkas} width={90} tick={{ fontSize: 12 }} />
                  </>
                )}
                <Tooltip formatter={(v) => formatRupiah(Number(v))} />
                <Legend />
                <Bar dataKey="final" name="Nilai final tervalidasi" stackId="a" fill={FINAL} />
                <Bar dataKey="belumFinal" name="Taksiran awal (belum final)" stackId="a" fill={AWAL} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="text-sm">
            <summary className="min-h-10 cursor-pointer py-2 text-primary">Lihat sebagai tabel</summary>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left">
                <thead className="text-muted"><tr><th className="py-1 font-medium">Kategori</th><th className="py-1 text-right font-medium">Kejadian</th><th className="py-1 text-right font-medium">Nilai final</th><th className="py-1 text-right font-medium">Taksiran awal</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.nama} className="border-t border-border">
                      <td className="py-1">{r.nama}</td><td className="py-1 text-right tabular-nums">{r.jumlah}</td>
                      <td className="py-1 text-right tabular-nums">{formatRupiah(r.final)}</td><td className="py-1 text-right tabular-nums">{formatRupiah(r.belumFinal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </Card>
  );
}

const bulanLabel = (k: string) => `${BULAN_LABEL[Number(k.slice(5, 7))].slice(0, 3)} ${k.slice(0, 4)}`;

export function RekapDashboard() {
  const rows = useLiveQuery(() => db().kejadian.toArray(), [], null);
  const [tahun, setTahun] = useState<string>("semua");
  const facts = useMemo(() => (rows ?? []).map(toFacts), [rows]);
  const years = useMemo(() => [...new Set(facts.map((f) => f.tanggal.slice(0, 4)))].sort().reverse(), [facts]);
  const filter = useMemo(() => ({ tahun: tahun === "semua" ? undefined : Number(tahun) }), [tahun]);
  const r = useMemo(() => rekap(facts, filter), [facts, filter]);

  if (rows === null) return <p className="text-muted">Memuat…</p>;

  const exportCsv = () => {
    const blob = new Blob(["﻿" + rekapCsv(facts, filter)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rekap-kejadian-${tahun}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Tahun" htmlFor="tahun">
          <select id="tahun" className={inputClass + " w-auto"} value={tahun} onChange={(e) => setTahun(e.target.value)}>
            <option value="semua">Semua tahun</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
        <Button variant="secondary" onClick={exportCsv} disabled={r.jumlahKejadian === 0}>Unduh CSV</Button>
      </div>
      <p className="text-sm text-muted">
        Dihitung dari catatan di perangkat ini, di luar draf. Nilai final hanya ada setelah divalidasi; selebihnya berupa
        taksiran awal. Berkas CSV hanya memuat tingkat kecamatan, tanpa alamat dan koordinat.
      </p>

      {r.jumlahKejadian === 0 ? (
        <Card><p className="text-muted">Belum ada kejadian yang diajukan pada pilihan ini.</p></Card>
      ) : (
        <>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Kejadian" value={formatNumber(r.jumlahKejadian)} note={`${formatNumber(r.jumlahFinal)} sudah bernilai final`} />
            <Stat label="Total nilai final tervalidasi" value={formatRupiah(r.totalFinal)} />
            <Stat
              label="Taksiran awal, belum final"
              value={formatRupiah(r.totalBelumFinal.tengah)}
              note={`Rentang ${formatRupiahRingkas(r.totalBelumFinal.min)} – ${formatRupiahRingkas(r.totalBelumFinal.max)}`}
            />
            <Stat label="Rata-rata per kejadian" value={r.rataPerKejadian !== null ? formatRupiah(r.rataPerKejadian) : "-"} note="Nilai final bila ada, selain itu nilai tengah taksiran" />
            <Stat label="Nilai per m²" value={r.nilaiPerM2 !== null ? formatRupiah(r.nilaiPerM2) : "-"} note={`${formatNumber(r.totalLuasM2, 0)} m² terdampak tercatat`} />
            <Stat label="Nilai sebelum kejadian" value={formatRupiah(r.totalSebelum)} note="Dihitung dari komponen yang ditaksir" />
            <Stat
              label="Aset diselamatkan"
              value={formatRupiah(r.asetDiselamatkan)}
              note="Nilai sebelum kejadian dikurangi kerugian, per komponen"
            />
            <Stat label="Korban" value={`${r.korbanLuka} luka, ${r.korbanMeninggal} meninggal`} note="Korban luka-luka dan meninggal dunia" />
          </dl>

          <Card className="space-y-3">
            <h2 className="text-lg font-semibold">Kerugian menurut kelompok</h2>
            <p className="text-sm text-muted">
              Nilai final bila sudah divalidasi, selain itu nilai tengah taksiran. Kerugian tidak langsung tidak dihitung.
            </p>
            <dl className="grid gap-3 sm:grid-cols-3">
              {KELOMPOK_ORDER.map((kunci) => (
                <div key={kunci}>
                  <dt className="text-sm text-muted">{KELOMPOK_LABEL[kunci]}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{formatRupiah(r.perKelompok[kunci])}</dd>
                </div>
              ))}
            </dl>
            <p className="tabular-nums">
              Total: <span className="font-semibold">{formatRupiah(r.perKelompok.bangunan + r.perKelompok.isi + r.perKelompok.lainnya)}</span>
            </p>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <BucketChart title="Per bulan" data={r.perBulan} label={bulanLabel} />
            <BucketChart title="Per kecamatan" data={r.perKecamatan.slice(0, 10)} label={(k) => k} layout="vertical" />
            <BucketChart title="Per jenis objek" data={r.perJenisObjek} label={jenisLabel} layout="vertical" />
            <BucketChart title="Per penyebab" data={r.perPenyebab} label={(k) => (k === "belum_ditentukan" ? "Belum ditentukan" : penyebabLabel(k))} layout="vertical" />
          </div>
        </>
      )}
    </div>
  );
}
