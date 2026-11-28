import type { Metadata } from "next";
import { BaselineCharts } from "@/components/baseline-charts";
import { Reveal } from "@/components/motion";
import { Badge, Card } from "@/components/ui";
import { detectRoundNumbers } from "@/lib/calc/quality";
import { OBJEK_COLUMNS } from "@/lib/calc/baseline";
import { getBaseline } from "@/lib/db/baseline";
import { BULAN_LABEL, JENIS_OBJEK_LABEL, PENYEBAB_LABEL, formatNumber } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = { title: "Kondisi Saat Ini" };

const ROUND_UNIT = 500_000;

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-[3px] border border-border/85 bg-surface/95 p-5">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1.5 font-mono text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
      {note ? <p className="mt-1.5 text-xs leading-relaxed text-muted">{note}</p> : null}
    </div>
  );
}

function BreakdownTable({ title, data, labels, total }: {
  title: string; data: Record<string, number>; labels: Record<string, string>; total: number;
}) {
  return (
    <Card aria-labelledby={title}>
      <h2 id={title} className="text-lg font-semibold tracking-[-0.01em]">{title}</h2>
      <table className="mt-3 w-full text-left text-sm sm:text-base">
        <thead className="text-xs text-muted">
          <tr>
            <th className="py-1.5 font-medium">Kategori</th>
            <th className="py-1.5 text-right font-medium">Kejadian</th>
            <th className="py-1.5 text-right font-medium">Porsi</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(data).map(([k, v]) => {
            const share = total ? (v / total) * 100 : 0;
            return (
              <tr key={k} className="border-t border-border/70">
                <td className="py-2.5 pr-3">
                  <span className="block">{labels[k] ?? k}</span>
                  <span className="mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-border/40" aria-hidden="true">
                    <span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, share)}%` }} />
                  </span>
                </td>
                <td className="py-2.5 align-top text-right font-mono text-sm tabular-nums">{formatNumber(v)}</td>
                <td className="py-2.5 pl-3 align-top text-right font-mono text-sm tabular-nums text-muted">{formatNumber(share, 1)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

export default async function KondisiSaatIniPage() {
  const { rows, summary: s, sumber } = await getBaseline();
  const round = detectRoundNumbers(rows.map((r) => r.taksiran_kerugian), { unit: ROUND_UNIT });
  const totalPenyebab = Object.values(s.perPenyebab).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{s.periodeAwal} – {s.periodeAkhir}</Badge>
          <span className="font-mono text-xs text-muted">{s.jumlahBulan} bulan · data/{sumber}</span>
        </div>
        <h1 className="text-3xl font-semibold tracking-[-0.025em] sm:text-4xl">Kondisi Saat Ini</h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted sm:text-lg">
          Ringkasan statistik bulanan kebakaran Kota Surabaya. Seluruh angka dihitung ulang langsung dari berkas sumber,
          bukan dari angka yang ditulis manual.
        </p>
      </header>

      <Reveal>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label="Jumlah kejadian tercatat" value={formatNumber(s.totalKejadian)} />
          <Stat
            label="Total taksiran kerugian"
            value={formatRupiah(s.totalTaksiran)}
            note="Berupa satu angka taksiran per bulan, tanpa basis penilaian dan validator yang tercatat."
          />
          <Stat
            label="Kejadian non-bangunan"
            value={`${formatNumber(s.persenNonBangunan, 1)}%`}
            note={`${formatNumber(s.kejadianNonBangunan)} kejadian (lahan, sampah, lain-lain)`}
          />
          <Stat
            label="Penyebab masih dalam penyelidikan"
            value={`${formatNumber(s.persenDalamPenyelidikan, 1)}%`}
            note={`${formatNumber(s.kejadianDalamPenyelidikan)} dari ${formatNumber(totalPenyebab)} kejadian`}
          />
          <Stat label="Korban luka-luka" value={formatNumber(s.totalKorbanLuka)} />
          <Stat label="Korban meninggal dunia" value={formatNumber(s.totalKorbanMeninggal)} />
        </dl>
      </Reveal>

      <Reveal>
        <section className="rounded-xl border border-notice-fg/20 bg-notice-bg p-5 text-notice-fg">
          <h2 className="text-base font-semibold">Catatan tentang pencatatan taksiran</h2>
          <p className="mt-1 text-sm leading-relaxed">
            Pada {formatNumber(round.jumlahBulat)} dari {formatNumber(round.total)} bulan, nilai taksiran merupakan
            kelipatan {formatRupiah(ROUND_UNIT)}. Pola ini menunjukkan bahwa taksiran kemungkinan masih berupa perkiraan,
            sehingga basis penilaian perlu dicatat agar nilainya dapat ditelusuri. Ini adalah gambaran awal dari data
            agregat, bukan penilaian atas petugas atau kejadian tertentu.
          </p>
        </section>
      </Reveal>

      <Reveal>
        <BaselineCharts
          data={rows.map((r) => ({
            label: `${BULAN_LABEL[r.bulan].slice(0, 3)} ${String(r.tahun).slice(2)}`,
            kejadian: OBJEK_COLUMNS.reduce((sum, c) => sum + r[c], 0),
            taksiran: r.taksiran_kerugian,
          }))}
        />
      </Reveal>

      <Reveal>
        <div className="grid gap-4 lg:grid-cols-2">
          <BreakdownTable title="Menurut jenis objek" data={s.perJenisObjek} labels={JENIS_OBJEK_LABEL} total={s.totalKejadian} />
          <BreakdownTable title="Menurut penyebab" data={s.perPenyebab} labels={PENYEBAB_LABEL} total={totalPenyebab} />
        </div>
      </Reveal>

      <Reveal>
        <Card aria-labelledby="per-bulan">
          <h2 id="per-bulan" className="text-lg font-semibold tracking-[-0.01em]">Rincian per bulan</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm sm:text-base">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-1.5 font-medium">Periode</th>
                  <th className="py-1.5 text-right font-medium">Kejadian</th>
                  <th className="py-1.5 text-right font-medium">Luas bangunan (m²)</th>
                  <th className="py-1.5 text-right font-medium">Taksiran kerugian</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                const kejadian =
                  r.objek_bangunan_perumahan + r.objek_bangunan_industri + r.objek_bangunan_umum_dagang +
                  r.objek_kendaraan_roda_kurang_4 + r.objek_kendaraan_roda_4 + r.objek_kendaraan_roda_lebih_4 +
                  r.objek_non_bangunan_alang_alang + r.objek_non_bangunan_sampah + r.objek_non_bangunan_lain_lain;
                return (
                  <tr key={`${r.tahun}-${r.bulan}`} className="border-t border-border/70">
                    <td className="py-2">{BULAN_LABEL[r.bulan]} {r.tahun}</td>
                    <td className="py-2 text-right font-mono text-sm tabular-nums">{formatNumber(kejadian)}</td>
                    <td className="py-2 text-right font-mono text-sm tabular-nums">{formatNumber(r.luas_bangunan)}</td>
                    <td className="py-2 text-right font-mono text-sm tabular-nums">{formatRupiah(r.taksiran_kerugian)}</td>
                  </tr>
                );
              })}
              </tbody>
            </table>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
