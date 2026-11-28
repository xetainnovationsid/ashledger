import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import {
  BaselineChartSection,
  EditorialDirectory,
  HomeHero,
  SystemStory,
  ValuationSheet,
  type BaselineMonthPoint,
  type StoryChapter,
} from "@/components/home-interactive";
import { Reveal } from "@/components/motion";
import { OBJEK_COLUMNS } from "@/lib/calc/baseline";
import { detectRoundNumbers } from "@/lib/calc/quality";
import { getBaseline } from "@/lib/db/baseline";
import { BULAN_LABEL } from "@/lib/labels";

const CHAPTERS: StoryChapter[] = [
  {
    kode: "01",
    labelPendek: "Lapangan",
    judul: "Dapat dipakai di lokasi tanpa sinyal",
    isi: "Isian dan foto tersimpan otomatis di perangkat melalui IndexedDB dan dikirim ke server begitu koneksi kembali.",
    href: "/panduan",
    tautan: "Buka panduan petugas",
  },
  {
    kode: "02",
    labelPendek: "Rentang",
    judul: "Lima pita kerusakan dengan rumus terbuka",
    isi: "Petugas memilih pita kerusakan sesuai kondisi lapangan; persentase manual tetap menjaga batas minimum dan maksimum pita.",
    href: "/metodologi",
    tautan: "Lihat rumus perhitungan",
  },
  {
    kode: "03",
    labelPendek: "Transparan",
    judul: "Kosong dicatat, bukan dianggap nol",
    isi: "Bagian yang tidak ditaksir wajib disertai alasan tertulis sehingga tidak pernah menyamar menjadi angka nol di rekap.",
    href: "/kamus-data",
    tautan: "Lihat kamus data",
  },
  {
    kode: "04",
    labelPendek: "Validasi",
    judul: "Penilai berbeda dari validator",
    isi: "Nilai final ditetapkan oleh validator berbeda sebelum arsip dikunci; aturan ini ditegakkan di trigger dan RLS database.",
    href: "/metodologi",
    tautan: "Pelajari alur validasi",
  },
];

const ROUND_UNIT = 500_000;

export default async function Home() {
  const { rows, summary: s } = await getBaseline();
  const round = detectRoundNumbers(rows.map((r) => r.taksiran_kerugian), { unit: ROUND_UNIT });

  const months: BaselineMonthPoint[] = rows.map((r) => ({
    key: `${r.tahun}-${r.bulan}`,
    shortLabel: `${BULAN_LABEL[r.bulan].slice(0, 3)} ${String(r.tahun).slice(2)}`,
    fullLabel: `${BULAN_LABEL[r.bulan]} ${r.tahun}`,
    kejadian: OBJEK_COLUMNS.reduce((sum, c) => sum + r[c], 0),
    luasBangunan: r.luas_bangunan,
    taksiran: r.taksiran_kerugian,
    bulat500rb: r.taksiran_kerugian > 0 && r.taksiran_kerugian % ROUND_UNIT === 0,
  }));

  return (
    <div className="space-y-16 sm:space-y-24">
      <HomeHero
        periodeAwal={s.periodeAwal}
        periodeAkhir={s.periodeAkhir}
        jumlahBulan={s.jumlahBulan}
        totalKejadian={s.totalKejadian}
        totalTaksiran={s.totalTaksiran}
        jumlahBulat={round.jumlahBulat}
        totalBulanRound={round.total}
      />

      <ValuationSheet />

      <SystemStory chapters={CHAPTERS} />

      <BaselineChartSection
        periodeAwal={s.periodeAwal}
        periodeAkhir={s.periodeAkhir}
        jumlahBulan={s.jumlahBulan}
        persenNonBangunan={s.persenNonBangunan}
        months={months}
      />

      <EditorialDirectory />

      {/* Quiet archival status footnote */}
      <Reveal>
        <aside
          aria-label="Status angka referensi"
          className="flex flex-col gap-3 border border-notice-fg/30 border-l-2 border-l-[#facc15] bg-notice-bg px-6 py-5 text-notice-fg sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="max-w-3xl text-sm leading-relaxed sm:text-base">
            <strong className="font-semibold">Status angka referensi:</strong> Harga satuan, faktor depresiasi, dan
            rentang kerusakan yang ditampilkan merupakan contoh kerja yang berstatus “perlu divalidasi DPKP”, bukan
            standar atau tarif resmi.
          </p>
          <Link
            href="/metodologi"
            className="inline-flex min-h-10 shrink-0 items-center gap-1 self-start text-sm font-semibold text-notice-fg underline underline-offset-4 sm:self-center"
          >
            <span>Pelajari batasan</span>
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </aside>
      </Reveal>
    </div>
  );
}





