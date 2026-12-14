"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import {
  Alert,
  Card,
  CardHeader,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { kualitasData } from "@/lib/calc/dashboard";
import { useSession } from "@/lib/auth/session";
import { dashboardScope } from "@/lib/dashboard-scope";
import { db } from "@/lib/db/local";
import { canSync } from "@/lib/sync/client";
import { toFacts } from "@/lib/facts";
import { formatNumber } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";

function Bar({ label, persen, detail }: { label: string; persen: number; detail?: string }) {
  const p = Math.round(persen * 10) / 10;
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm sm:text-base">
        <span className="font-medium text-foreground">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-primary">{formatNumber(p, 1)}%</span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-border/50"
        role="img"
        aria-label={`${label}: ${formatNumber(p, 1)} persen`}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${Math.min(100, Math.max(0, p))}%` }}
        />
      </div>
      {detail ? <p className="text-xs leading-relaxed text-muted sm:text-sm">{detail}</p> : null}
    </li>
  );
}

/** Descriptive statistics about how complete and traceable the records are. No scores or rankings. */
export function KualitasDashboard() {
  const rows = useLiveQuery(() => db().kejadian.toArray(), [], null);
  const { session } = useSession();
  const facts = useMemo(() => dashboardScope(rows ?? [], canSync(session)).rows.map(toFacts), [rows, session]);
  const q = useMemo(() => kualitasData(facts), [facts]);

  if (rows === null) return <p className="text-muted">Memuat…</p>;
  if (q.jumlahKejadian === 0) {
    return (
      <Alert tone="neutral" title="Belum ada data kualitas">
        Belum ada kejadian yang diajukan untuk dianalisis.
      </Alert>
    );
  }

  return (
    <div className="space-y-8">
      <Alert tone="info">
        Gambaran kelengkapan dan keterlacakan <strong className="font-semibold">{formatNumber(q.jumlahKejadian)}</strong>{" "}
        kejadian yang sudah diajukan (di luar draf). Tujuannya melihat bagian pencatatan yang perlu diperkuat, bukan
        menilai petugas.
      </Alert>

      <section aria-label="Ringkasan kualitas data" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Kejadian dianalisis"
          value={formatNumber(q.jumlahKejadian)}
          detail={`${formatNumber(q.kolomKosongBerAlasan)} kolom kosong tercatat dengan alasan`}
        />
        <StatCard
          tone="primary"
          label="Komponen ditaksir"
          value={formatNumber(q.jumlahKomponenDitaksir)}
          detail={`${formatNumber(q.keputusanTidakDitaksir)} komponen tercatat sengaja tidak ditaksir`}
        />
        <StatCard
          tone={q.angkaBulat.jumlah > 0 ? "notice" : "default"}
          label="Nilai awal kelipatan Rp1 jt"
          value={`${formatNumber(q.angkaBulat.persen, 1)}%`}
          detail={`${formatNumber(q.angkaBulat.jumlah)} dari ${formatNumber(q.jumlahKomponenDitaksir)} komponen`}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-5">
          <CardHeader
            eyebrow="01 · Kelengkapan"
            title="Kelengkapan kolom wajib"
            description="Persentase kejadian yang memiliki isi langsung pada lima kolom utama."
          />
          <ul className="space-y-4">
            <Bar label="Jam kejadian" persen={q.kelengkapan.jam} />
            <Bar label="Koordinat" persen={q.kelengkapan.koordinat} />
            <Bar label="Luas terdampak" persen={q.kelengkapan.luas} />
            <Bar label="Penyebab" persen={q.kelengkapan.penyebab} />
            <Bar label="Kerugian" persen={q.kelengkapan.kerugian} />
          </ul>
          <p className="border-t border-border/70 pt-3 text-sm leading-relaxed text-muted">
            Kolom yang kosong dengan alasan tercatat ({formatNumber(q.kolomKosongBerAlasan)} kolom) tidak dihitung
            sebagai terisi, tetapi tercatat sebagai keputusan. Komponen yang sengaja tidak ditaksir beserta alasannya:{" "}
            {formatNumber(q.keputusanTidakDitaksir)}.
          </p>
        </Card>

        <Card className="space-y-5">
          <CardHeader
            eyebrow="02 · Keterlacakan"
            title="Dasar dan validasi nilai"
            description={`Dihitung dari ${formatNumber(q.jumlahKomponenDitaksir)} komponen yang ditaksir.`}
          />
          <ul className="space-y-4">
            <Bar label="Komponen dengan basis penilaian tercatat" persen={q.persenBerBasis} />
            <Bar label="Komponen dengan nilai final tervalidasi" persen={q.persenTervalidasi} />
          </ul>
          <div className="space-y-2 border-t border-border/70 pt-4">
            <p className="text-xs font-semibold text-muted">Selisih nilai awal dan nilai final</p>
            {q.rataSelisihAbsolut === null ? (
              <p className="text-sm text-muted">Belum ada komponen yang memiliki nilai awal dan nilai final.</p>
            ) : (
              <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
                Rata-rata {formatRupiah(Math.round(q.rataSelisihAbsolut))}
                {q.rataSelisihPersen !== null ? (
                  <span className="ml-2 text-sm font-normal text-muted">
                    ({formatNumber(q.rataSelisihPersen, 1)}% dari nilai awal)
                  </span>
                ) : null}
              </p>
            )}
            <p className="text-sm leading-relaxed text-muted">
              Selisih menunjukkan seberapa jauh taksiran awal diperbarui setelah ditinjau validator.
            </p>
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <CardHeader
          eyebrow="03 · Pola Taksiran"
          title="Angka bulat dan berulang"
          description={`${formatNumber(q.angkaBulat.jumlah)} dari ${formatNumber(q.jumlahKomponenDitaksir)} nilai awal (${formatNumber(q.angkaBulat.persen, 1)}%) merupakan kelipatan ${formatRupiah(1_000_000)}.`}
        />
        {q.angkaBulat.berulang.length > 0 ? (
          <Table>
            <TableHead>
              <TableRow className="hover:bg-transparent">
                <Th>Nilai awal berulang</Th>
                <Th numeric>Frekuensi kemunculan</Th>
              </TableRow>
            </TableHead>
            <TableBody>
              {q.angkaBulat.berulang.map((b) => (
                <TableRow key={b.nilai}>
                  <Td className="font-mono tabular-nums">{formatRupiah(b.nilai)}</Td>
                  <Td numeric>{formatNumber(b.jumlah)} kali</Td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-sm text-muted">Tidak ada nilai yang berulang.</p>
        )}
        <p className="text-sm leading-relaxed text-muted">
          Nilai yang dihitung dari rumus jarang berupa angka bulat; angka bulat yang berulang dapat menandakan taksiran
          kasar.
        </p>
      </Card>
    </div>
  );
}
