import type { Metadata } from "next";
import { BaselineCharts } from "@/components/baseline-charts";
import { Reveal } from "@/components/motion";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  PageHeader,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { OBJEK_COLUMNS } from "@/lib/calc/baseline";
import { detectRoundNumbers } from "@/lib/calc/quality";
import { getBaseline } from "@/lib/db/baseline";
import { BULAN_LABEL, JENIS_OBJEK_LABEL, PENYEBAB_LABEL, formatNumber } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = { title: "Kondisi Saat Ini" };

const ROUND_UNIT = 500_000;

function BreakdownTable({
  eyebrow,
  title,
  data,
  labels,
  total,
}: {
  eyebrow: string;
  title: string;
  data: Record<string, number>;
  labels: Record<string, string>;
  total: number;
}) {
  return (
    <Card className="space-y-4">
      <CardHeader eyebrow={eyebrow} title={title} />
      <Table>
        <TableHead>
          <TableRow className="hover:bg-transparent">
            <Th>Kategori</Th>
            <Th numeric>Kejadian</Th>
            <Th numeric>Porsi</Th>
          </TableRow>
        </TableHead>
        <TableBody>
          {Object.entries(data).map(([k, v]) => {
            const share = total ? (v / total) * 100 : 0;
            return (
              <TableRow key={k}>
                <Td>
                  <span className="block font-medium text-foreground">{labels[k] ?? k}</span>
                  <span
                    className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-border/45"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full rounded-full bg-primary/80"
                      style={{ width: `${Math.min(100, share)}%` }}
                    />
                  </span>
                </Td>
                <Td numeric>{formatNumber(v)}</Td>
                <Td numeric className="text-muted">
                  {formatNumber(share, 1)}%
                </Td>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

export default async function KondisiSaatIniPage() {
  const { rows, summary: s, sumber } = await getBaseline();
  const round = detectRoundNumbers(
    rows.map((r) => r.taksiran_kerugian),
    { unit: ROUND_UNIT },
  );
  const totalPenyebab = Object.values(s.perPenyebab).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8 sm:space-y-10">
      <PageHeader
        eyebrow="Statistik Historis · DPKP Kota Surabaya"
        title="Kondisi Saat Ini"
        description="Ringkasan statistik bulanan kebakaran Kota Surabaya. Seluruh angka dihitung ulang langsung dari berkas sumber, bukan dari angka yang ditulis manual."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="info">
              {s.periodeAwal} – {s.periodeAkhir}
            </Badge>
            <Badge tone="neutral">
              {s.jumlahBulan} bulan · {sumber}
            </Badge>
          </div>
        }
      />

      <Reveal>
        <section aria-label="Ringkasan statistik utama" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="Jumlah kejadian tercatat" value={formatNumber(s.totalKejadian)} />
          <StatCard
            tone="primary"
            label="Total taksiran kerugian"
            value={formatRupiah(s.totalTaksiran)}
            detail="Berupa satu angka taksiran per bulan, tanpa basis penilaian dan validator yang tercatat."
          />
          <StatCard
            label="Kejadian non-bangunan"
            value={`${formatNumber(s.persenNonBangunan, 1)}%`}
            detail={`${formatNumber(s.kejadianNonBangunan)} kejadian (lahan, sampah, lain-lain)`}
          />
          <StatCard
            label="Penyebab masih dalam penyelidikan"
            value={`${formatNumber(s.persenDalamPenyelidikan, 1)}%`}
            detail={`${formatNumber(s.kejadianDalamPenyelidikan)} dari ${formatNumber(totalPenyebab)} kejadian`}
          />
          <StatCard label="Korban luka-luka" value={formatNumber(s.totalKorbanLuka)} />
          <StatCard label="Korban meninggal dunia" value={formatNumber(s.totalKorbanMeninggal)} />
        </section>
      </Reveal>

      <Reveal>
        <Alert tone="notice" title="Catatan tentang pencatatan taksiran">
          Pada {formatNumber(round.jumlahBulat)} dari {formatNumber(round.total)} bulan, nilai taksiran merupakan
          kelipatan {formatRupiah(ROUND_UNIT)}. Pola ini menunjukkan bahwa taksiran kemungkinan masih berupa perkiraan,
          sehingga basis penilaian perlu dicatat agar nilainya dapat ditelusuri. Ini adalah gambaran awal dari data
          agregat, bukan penilaian atas petugas atau kejadian tertentu.
        </Alert>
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
        <div className="grid gap-5 lg:grid-cols-2">
          <BreakdownTable
            eyebrow="Distribusi · Objek"
            title="Menurut jenis objek"
            data={s.perJenisObjek}
            labels={JENIS_OBJEK_LABEL}
            total={s.totalKejadian}
          />
          <BreakdownTable
            eyebrow="Distribusi · Penyebab"
            title="Menurut penyebab"
            data={s.perPenyebab}
            labels={PENYEBAB_LABEL}
            total={totalPenyebab}
          />
        </div>
      </Reveal>

      <Reveal>
        <Card className="space-y-4">
          <CardHeader
            eyebrow="Data Sumber Bulanan"
            title="Rincian per bulan"
            description={`Periode ${s.periodeAwal} – ${s.periodeAkhir} (${s.jumlahBulan} bulan) dari ${sumber}.`}
          />
          <Table>
            <TableHead>
              <TableRow className="hover:bg-transparent">
                <Th numeric>ID</Th>
                <Th>Periode</Th>
                <Th numeric>Kejadian</Th>
                <Th numeric>Luas bangunan (m²)</Th>
                <Th numeric>Taksiran kerugian</Th>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => {
                const kejadian =
                  r.objek_bangunan_perumahan +
                  r.objek_bangunan_industri +
                  r.objek_bangunan_umum_dagang +
                  r.objek_kendaraan_roda_kurang_4 +
                  r.objek_kendaraan_roda_4 +
                  r.objek_kendaraan_roda_lebih_4 +
                  r.objek_non_bangunan_alang_alang +
                  r.objek_non_bangunan_sampah +
                  r.objek_non_bangunan_lain_lain;
                return (
                  <TableRow key={r.id ?? `${r.tahun}-${r.bulan}`}>
                    <Td numeric className="text-muted">
                      {r.id !== undefined ? formatNumber(r.id) : "—"}
                    </Td>
                    <Td className="font-medium whitespace-nowrap">
                      {BULAN_LABEL[r.bulan]} {r.tahun}
                    </Td>
                    <Td numeric>{formatNumber(kejadian)}</Td>
                    <Td numeric>{formatNumber(r.luas_bangunan)}</Td>
                    <Td numeric>{formatRupiah(r.taksiran_kerugian)}</Td>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      </Reveal>
    </div>
  );
}
