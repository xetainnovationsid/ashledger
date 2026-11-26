import type { Metadata } from "next";
import { BaselineCharts } from "@/components/baseline-charts";
import { detectRoundNumbers } from "@/lib/calc/quality";
import { OBJEK_COLUMNS } from "@/lib/calc/baseline";
import { getBaseline } from "@/lib/db/baseline";
import { BULAN_LABEL, JENIS_OBJEK_LABEL, PENYEBAB_LABEL, formatNumber } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = { title: "Kondisi Saat Ini" };

const ROUND_UNIT = 500_000;

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
    </div>
  );
}

function BreakdownTable({ title, data, labels, total }: {
  title: string; data: Record<string, number>; labels: Record<string, string>; total: number;
}) {
  return (
    <section aria-labelledby={title} className="rounded-lg border border-border bg-surface p-4">
      <h2 id={title} className="text-lg font-semibold">{title}</h2>
      <table className="mt-3 w-full text-left text-base">
        <thead className="text-sm text-muted">
          <tr><th className="py-1 font-medium">Kategori</th><th className="py-1 text-right font-medium">Kejadian</th><th className="py-1 text-right font-medium">Porsi</th></tr>
        </thead>
        <tbody>
          {Object.entries(data).map(([k, v]) => (
            <tr key={k} className="border-t border-border">
              <td className="py-2 pr-2">{labels[k] ?? k}</td>
              <td className="py-2 text-right tabular-nums">{formatNumber(v)}</td>
              <td className="py-2 text-right tabular-nums">{formatNumber(total ? (v / total) * 100 : 0, 1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default async function KondisiSaatIniPage() {
  const { rows, summary: s, sumber } = await getBaseline();
  const round = detectRoundNumbers(rows.map((r) => r.taksiran_kerugian), { unit: ROUND_UNIT });
  const totalPenyebab = Object.values(s.perPenyebab).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Kondisi Saat Ini</h1>
        <p className="mt-2 max-w-3xl text-lg text-muted">
          Ringkasan statistik bulanan kebakaran Kota Surabaya, {s.periodeAwal} sampai{" "}
          {s.periodeAkhir} ({s.jumlahBulan} bulan). Seluruh angka dihitung ulang dari berkas{" "}
          <code className="rounded bg-border/40 px-1 text-sm">data/{sumber}</code>, bukan dari angka yang ditulis manual.
        </p>
      </header>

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

      <section className="rounded-lg border border-border bg-notice-bg p-4 text-notice-fg">
        <h2 className="text-lg font-semibold">Catatan tentang pencatatan taksiran</h2>
        <p className="mt-1">
          Pada {formatNumber(round.jumlahBulat)} dari {formatNumber(round.total)} bulan, nilai taksiran merupakan
          kelipatan {formatRupiah(ROUND_UNIT)}. Pola ini menunjukkan bahwa taksiran kemungkinan masih berupa perkiraan,
          sehingga basis penilaian perlu dicatat agar nilainya dapat ditelusuri. Ini adalah gambaran awal dari data
          agregat, bukan penilaian atas petugas atau kejadian tertentu.
        </p>
      </section>

      <BaselineCharts
        data={rows.map((r) => ({
          label: `${BULAN_LABEL[r.bulan].slice(0, 3)} ${String(r.tahun).slice(2)}`,
          kejadian: OBJEK_COLUMNS.reduce((sum, c) => sum + r[c], 0),
          taksiran: r.taksiran_kerugian,
        }))}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <BreakdownTable title="Menurut jenis objek" data={s.perJenisObjek} labels={JENIS_OBJEK_LABEL} total={s.totalKejadian} />
        <BreakdownTable title="Menurut penyebab" data={s.perPenyebab} labels={PENYEBAB_LABEL} total={totalPenyebab} />
      </div>

      <section aria-labelledby="per-bulan" className="rounded-lg border border-border bg-surface p-4">
        <h2 id="per-bulan" className="text-lg font-semibold">Rincian per bulan</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-base">
            <thead className="text-sm text-muted">
              <tr>
                <th className="py-1 font-medium">Periode</th>
                <th className="py-1 text-right font-medium">Kejadian</th>
                <th className="py-1 text-right font-medium">Luas bangunan (m²)</th>
                <th className="py-1 text-right font-medium">Taksiran kerugian</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const kejadian =
                  r.objek_bangunan_perumahan + r.objek_bangunan_industri + r.objek_bangunan_umum_dagang +
                  r.objek_kendaraan_roda_kurang_4 + r.objek_kendaraan_roda_4 + r.objek_kendaraan_roda_lebih_4 +
                  r.objek_non_bangunan_alang_alang + r.objek_non_bangunan_sampah + r.objek_non_bangunan_lain_lain;
                return (
                  <tr key={`${r.tahun}-${r.bulan}`} className="border-t border-border">
                    <td className="py-2">{BULAN_LABEL[r.bulan]} {r.tahun}</td>
                    <td className="py-2 text-right tabular-nums">{formatNumber(kejadian)}</td>
                    <td className="py-2 text-right tabular-nums">{formatNumber(r.luas_bangunan)}</td>
                    <td className="py-2 text-right tabular-nums">{formatRupiah(r.taksiran_kerugian)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
