"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronDown, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RekapTabular } from "@/components/dashboard/rekap-tabular";
import { Reveal } from "@/components/motion";
import {
  Alert,
  Button,
  Card,
  CardHeader,
  Field,
  selectClass,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { rekap, rekapCsv, rekapRows, type Bucket } from "@/lib/calc/dashboard";
import { KELOMPOK_LABEL, KELOMPOK_ORDER } from "@/lib/calc/summary";
import { useSession } from "@/lib/auth/session";
import { dashboardScope } from "@/lib/dashboard-scope";
import { db } from "@/lib/db/local";
import { canSync } from "@/lib/sync/client";
import { toFacts } from "@/lib/facts";
import { BULAN_LABEL, formatNumber, jenisLabel, penyebabLabel } from "@/lib/labels";
import { formatRupiah, formatRupiahRingkas } from "@/lib/money";

/** A tile amount in short form so it always fits the card; the exact rupiah stays in the tooltip. */
const tileRupiah = (v: number) => <span title={formatRupiah(v)}>{formatRupiahRingkas(v)}</span>;

// Surabaya luminous cobalt & heraldic gold pair with WCAG graphic contrast on royal cobalt cards.
const FINAL = "var(--primary)";
const AWAL = "var(--accent-gold)";

function BucketChart({
  eyebrow,
  title,
  data,
  label,
  layout = "horizontal",
}: {
  eyebrow: string;
  title: string;
  data: Bucket[];
  label: (k: string) => string;
  layout?: "horizontal" | "vertical";
}) {
  const rows = data.map((b) => ({ nama: label(b.kunci), final: b.final, belumFinal: b.belumFinal, jumlah: b.jumlah }));
  const vertical = layout === "vertical";
  return (
    <Card className="space-y-4">
      <CardHeader eyebrow={eyebrow} title={title} />
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Belum ada data.</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={`Grafik ${title}`}
            style={{ height: vertical ? Math.max(200, rows.length * 40) : 270 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout={layout} margin={{ top: 8, left: vertical ? 24 : 0, right: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={vertical} horizontal={!vertical} />
                {vertical ? (
                  <>
                    <XAxis
                      type="number"
                      tickFormatter={formatRupiahRingkas}
                      tick={{ fontSize: 12, fill: "var(--muted)" }}
                      axisLine={{ stroke: "var(--border)" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="nama"
                      width={115}
                      tick={{ fontSize: 12, fill: "var(--muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                  </>
                ) : (
                  <>
                    <XAxis
                      dataKey="nama"
                      tick={{ fontSize: 12, fill: "var(--muted)" }}
                      axisLine={{ stroke: "var(--border)" }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={formatRupiahRingkas}
                      width={88}
                      tick={{ fontSize: 12, fill: "var(--muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                  </>
                )}
                <Tooltip
                  cursor={{ fill: "color-mix(in srgb, var(--primary) 12%, transparent)" }}
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: "3px",
                    color: "var(--foreground)",
                    fontSize: "13px",
                  }}
                  formatter={(v) => formatRupiah(Number(v))}
                />
                <Legend wrapperStyle={{ fontSize: "12px", color: "var(--muted)", paddingTop: "8px" }} />
                <Bar dataKey="final" name="Nilai final tervalidasi" stackId="a" fill={FINAL} />
                <Bar dataKey="belumFinal" name="Taksiran awal (belum final)" stackId="a" fill={AWAL} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="group border-t border-border/70 pt-2 text-sm">
            <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 py-2 font-medium text-primary hover:underline [&::-webkit-details-marker]:hidden">
              <span>Lihat rincian tabel ({rows.length} baris)</span>
              <ChevronDown
                className="size-4 transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-2">
              <Table>
                <TableHead>
                  <TableRow className="hover:bg-transparent">
                    <Th>Kategori</Th>
                    <Th numeric>Kejadian</Th>
                    <Th numeric>Nilai final</Th>
                    <Th numeric>Taksiran awal</Th>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.nama}>
                      <Td className="font-medium">{r.nama}</Td>
                      <Td numeric>{formatNumber(r.jumlah)}</Td>
                      <Td numeric>{formatRupiah(r.final)}</Td>
                      <Td numeric>{formatRupiah(r.belumFinal)}</Td>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
  const { session } = useSession();
  const scope = useMemo(() => dashboardScope(rows ?? [], canSync(session)), [rows, session]);
  const facts = useMemo(() => scope.rows.map(toFacts), [scope]);
  const years = useMemo(() => [...new Set(facts.map((f) => f.tanggal.slice(0, 4)))].sort().reverse(), [facts]);
  const filter = useMemo(() => ({ tahun: tahun === "semua" ? undefined : Number(tahun) }), [tahun]);
  const r = useMemo(() => rekap(facts, filter), [facts, filter]);
  const tabularRows = useMemo(() => rekapRows(facts, filter), [facts, filter]);

  const offServer = scope.excluded;

  if (rows === null) return <p className="text-muted">Memuat…</p>;

  const exportCsv = () => {
    const blob = new Blob(["\uFEFF" + rekapCsv(facts, filter)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rekap-kejadian-${tahun}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-8">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="w-full max-w-xs">
            <Field label="Filter tahun" htmlFor="tahun">
              <select
                id="tahun"
                className={selectClass}
                value={tahun}
                onChange={(e) => setTahun(e.target.value)}
              >
                <option value="semua">Semua tahun</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Button variant="secondary" onClick={exportCsv} disabled={r.jumlahKejadian === 0}>
            <Download className="size-4" aria-hidden="true" />
            <span>Unduh CSV</span>
          </Button>
        </div>
        <p className="border-t border-border/70 pt-3 text-sm leading-relaxed text-muted">
          {canSync(session) ? "Dihitung dari seluruh catatan yang sudah sampai di server, di luar draf." : "Dihitung dari catatan di perangkat ini, di luar draf."} Nilai final hanya ada setelah divalidasi; selebihnya
          berupa taksiran awal. Berkas CSV hanya memuat tingkat kecamatan, tanpa alamat dan koordinat.
        </p>
      </Card>

      {offServer.demo + offServer.belumTersinkron > 0 ? (
        <Alert tone="notice" title="Ada catatan di perangkat ini yang belum dihitung">
          Rekap hanya menghitung catatan yang sudah sampai di server, supaya sama di semua akun.
          {offServer.belumTersinkron > 0 ? ` ${offServer.belumTersinkron} record di perangkat ini belum tersinkron (menunggu, konflik, atau hanya tersimpan lokal) dan belum dihitung.` : ""}
          {offServer.demo > 0 ? ` ${offServer.demo} record adalah data demo yang tidak dikirim ke server.` : ""}
        </Alert>
      ) : null}

      {r.jumlahKejadian === 0 ? (
        <Alert tone="neutral" title="Belum ada data rekap">
          Belum ada kejadian yang diajukan pada pilihan tahun ini.
        </Alert>
      ) : (
        <>
          <section aria-label="Ringkasan rekap kerugian" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Kejadian diajukan"
              value={formatNumber(r.jumlahKejadian)}
              detail={`${formatNumber(r.jumlahFinal)} sudah bernilai final`}
            />
            <StatCard
              tone="primary"
              label="Total nilai final tervalidasi"
              value={tileRupiah(r.totalFinal)}
              detail="Nilai kerugian yang telah ditetapkan validator"
            />
            <StatCard
              tone={r.totalBelumFinal.tengah > 0 ? "notice" : "default"}
              label="Taksiran awal (belum final)"
              value={tileRupiah(r.totalBelumFinal.tengah)}
              detail={`Rentang ${formatRupiahRingkas(r.totalBelumFinal.min)} – ${formatRupiahRingkas(r.totalBelumFinal.max)}`}
            />
            <StatCard
              label="Korban tercatat"
              value={`${r.korbanLuka} luka · ${r.korbanMeninggal} meninggal`}
              detail="Korban luka-luka dan meninggal dunia"
            />
            <StatCard
              label="Rata-rata per kejadian"
              value={r.rataPerKejadian !== null ? tileRupiah(r.rataPerKejadian) : "—"}
              detail="Nilai final bila ada, selain itu nilai tengah taksiran"
            />
            <StatCard
              label="Nilai per m²"
              value={r.nilaiPerM2 !== null ? tileRupiah(r.nilaiPerM2) : "—"}
              detail={`${formatNumber(r.totalLuasM2, 0)} m² terdampak tercatat`}
            />
            <StatCard
              label="Nilai sebelum kejadian"
              value={tileRupiah(r.totalSebelum)}
              detail="Dihitung dari komponen yang ditaksir"
            />
            <StatCard
              label="Aset diselamatkan"
              value={tileRupiah(r.asetDiselamatkan)}
              detail="Nilai sebelum kejadian dikurangi kerugian, per komponen"
            />
          </section>

          <Reveal>
            <Card className="space-y-4">
              <CardHeader
                eyebrow="Ringkasan Kelompok Aset"
                title="Kerugian menurut kelompok"
                description="Nilai final bila sudah divalidasi, selain itu nilai tengah taksiran. Kerugian tidak langsung tidak dihitung."
              />
              <dl className="grid gap-3 sm:grid-cols-3">
                {KELOMPOK_ORDER.map((kunci) => (
                  <div key={kunci} className="rounded-xl border border-border/80 bg-background/65 p-4">
                    <dt className="text-sm font-medium text-muted">
                      {KELOMPOK_LABEL[kunci]}
                    </dt>
                    <dd className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-foreground">
                      {formatRupiah(r.perKelompok[kunci])}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 font-mono text-sm tabular-nums">
                <span className="font-semibold text-muted">Total seluruh kelompok</span>
                <span className="text-lg font-semibold text-primary">
                  {formatRupiah(r.perKelompok.bangunan + r.perKelompok.isi + r.perKelompok.lainnya)}
                </span>
              </div>
            </Card>
          </Reveal>

          <Reveal>
            <div className="grid gap-5 lg:grid-cols-2">
              <BucketChart eyebrow="Distribusi · Waktu" title="Per bulan" data={r.perBulan} label={bulanLabel} />
              <BucketChart
                eyebrow="Distribusi · Wilayah"
                title="Per kecamatan"
                data={r.perKecamatan.slice(0, 10)}
                label={(k) => k}
                layout="vertical"
              />
              <BucketChart
                eyebrow="Distribusi · Objek"
                title="Per jenis objek"
                data={r.perJenisObjek}
                label={jenisLabel}
                layout="vertical"
              />
              <BucketChart
                eyebrow="Distribusi · Penyebab"
                title="Per penyebab"
                data={r.perPenyebab}
                label={(k) => (k === "belum_ditentukan" ? "Belum ditentukan" : penyebabLabel(k))}
                layout="vertical"
              />
            </div>
          </Reveal>

          <Reveal>
            <RekapTabular rows={tabularRows} tahun={tahun} />
          </Reveal>
        </>
      )}
    </div>
  );
}
