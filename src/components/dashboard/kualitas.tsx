"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import { Card } from "@/components/ui";
import { kualitasData } from "@/lib/calc/dashboard";
import { db } from "@/lib/db/local";
import { toFacts } from "@/lib/facts";
import { formatNumber } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";

function Bar({ label, persen, detail }: { label: string; persen: number; detail?: string }) {
  const p = Math.round(persen * 10) / 10;
  return (
    <li className="space-y-1">
      <div className="flex items-baseline justify-between gap-3">
        <span>{label}</span>
        <span className="tabular-nums font-semibold">{formatNumber(p, 1)}%</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-border/50" role="img" aria-label={`${label}: ${formatNumber(p, 1)} persen`}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, p))}%` }} />
      </div>
      {detail ? <p className="text-sm text-muted">{detail}</p> : null}
    </li>
  );
}

/** Descriptive statistics about how complete and traceable the records are. No scores or rankings. */
export function KualitasDashboard() {
  const rows = useLiveQuery(() => db().kejadian.toArray(), [], null);
  const facts = useMemo(() => (rows ?? []).map(toFacts), [rows]);
  const q = useMemo(() => kualitasData(facts), [facts]);

  if (rows === null) return <p className="text-muted">Memuat…</p>;
  if (q.jumlahKejadian === 0) return <Card><p className="text-muted">Belum ada kejadian yang diajukan untuk dianalisis.</p></Card>;

  return (
    <div className="space-y-6">
      <p className="text-muted">
        Gambaran kelengkapan dan keterlacakan {formatNumber(q.jumlahKejadian)} kejadian yang sudah diajukan (di luar draf).
        Tujuannya melihat bagian pencatatan yang perlu diperkuat, bukan menilai petugas.
      </p>

      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Kelengkapan kolom</h2>
        <ul className="space-y-4">
          <Bar label="Jam kejadian" persen={q.kelengkapan.jam} />
          <Bar label="Koordinat" persen={q.kelengkapan.koordinat} />
          <Bar label="Luas terdampak" persen={q.kelengkapan.luas} />
          <Bar label="Penyebab" persen={q.kelengkapan.penyebab} />
          <Bar label="Kerugian" persen={q.kelengkapan.kerugian} />
        </ul>
        <p className="text-sm text-muted">
          Kolom yang kosong dengan alasan tercatat ({formatNumber(q.kolomKosongBerAlasan)} kolom) tidak dihitung sebagai terisi,
          tetapi tercatat sebagai keputusan. Komponen yang sengaja tidak ditaksir beserta alasannya: {formatNumber(q.keputusanTidakDitaksir)}.
        </p>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Dasar dan validasi nilai</h2>
        <p className="text-sm text-muted">Dihitung dari {formatNumber(q.jumlahKomponenDitaksir)} komponen yang ditaksir.</p>
        <ul className="space-y-4">
          <Bar label="Komponen dengan basis penilaian tercatat" persen={q.persenBerBasis} />
          <Bar label="Komponen dengan nilai final tervalidasi" persen={q.persenTervalidasi} />
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Angka bulat dan berulang</h2>
        <p>
          {formatNumber(q.angkaBulat.jumlah)} dari {formatNumber(q.jumlahKomponenDitaksir)} nilai awal ({formatNumber(q.angkaBulat.persen, 1)}%)
          merupakan kelipatan {formatRupiah(1_000_000)}.
        </p>
        {q.angkaBulat.berulang.length > 0 ? (
          <ul className="list-disc space-y-1 pl-5 text-muted">
            {q.angkaBulat.berulang.map((b) => <li key={b.nilai}>{formatRupiah(b.nilai)} muncul {b.jumlah} kali</li>)}
          </ul>
        ) : <p className="text-sm text-muted">Tidak ada nilai yang berulang.</p>}
        <p className="text-sm text-muted">Nilai yang dihitung dari rumus jarang berupa angka bulat; angka bulat yang berulang dapat menandakan taksiran kasar.</p>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Selisih nilai awal dan nilai final</h2>
        {q.rataSelisihAbsolut === null ? (
          <p className="text-muted">Belum ada komponen yang memiliki nilai awal dan nilai final.</p>
        ) : (
          <p>
            Rata-rata selisih {formatRupiah(Math.round(q.rataSelisihAbsolut))}
            {q.rataSelisihPersen !== null ? ` (${formatNumber(q.rataSelisihPersen, 1)}% dari nilai awal)` : ""}.
          </p>
        )}
        <p className="text-sm text-muted">Selisih menunjukkan seberapa jauh taksiran awal diperbarui setelah ditinjau validator.</p>
      </Card>
    </div>
  );
}
