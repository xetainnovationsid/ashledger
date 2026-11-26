import { Badge, Card } from "@/components/ui";
import type { IncidentAssessment } from "@/lib/calc/assess";
import { KATEGORI_LABEL, verificationOf, type ComponentDraft } from "@/lib/calc/assess";
import { summarize, type KelompokRingkas, type Subtotal } from "@/lib/calc/summary";
import type { Range } from "@/lib/calc/types";
import { BASIS_LABEL } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";

export function RangeBlock({ range, large = false }: { range: Range; large?: boolean }) {
  const cell = (label: string, v: number, strong = false) => (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`tabular-nums ${large ? "text-xl" : "text-base"} ${strong ? "font-semibold" : ""}`}>{formatRupiah(v)}</dd>
    </div>
  );
  return (
    <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {cell("Minimum", range.min)}
      {cell("Nilai tengah", range.tengah, true)}
      {cell("Maksimum", range.max)}
    </dl>
  );
}

const rangeText = (r: Range) => `${formatRupiah(r.min)} – ${formatRupiah(r.max)}`;

/** One line of figures shared by groups and the total: loss range, value before, asset saved. */
function Figures({ s, strong = false }: { s: Subtotal; strong?: boolean }) {
  return (
    <dl className="grid gap-2 sm:grid-cols-3">
      <div>
        <dt className="text-sm text-muted">Kerugian (nilai tengah)</dt>
        <dd className={`tabular-nums ${strong ? "text-xl font-semibold" : "font-semibold"}`}>{formatRupiah(s.kerugian.tengah)}</dd>
        <dd className="text-sm text-muted tabular-nums">Rentang {rangeText(s.kerugian)}</dd>
        {s.final !== null ? <dd className="text-sm tabular-nums">Nilai final tervalidasi {formatRupiah(s.final)}</dd> : null}
      </div>
      <div>
        <dt className="text-sm text-muted">Nilai sebelum kejadian</dt>
        <dd className={`tabular-nums ${strong ? "text-xl" : ""}`}>{formatRupiah(s.sebelum)}</dd>
      </div>
      <div>
        <dt className="text-sm text-muted">Aset diselamatkan</dt>
        <dd className={`tabular-nums ${strong ? "text-xl" : ""}`}>{formatRupiah(s.selamat.tengah)}</dd>
        <dd className="text-sm text-muted tabular-nums">Rentang {rangeText(s.selamat)}</dd>
      </div>
    </dl>
  );
}

function ComponentCard({ c, assessment, ringkas }: {
  c: ComponentDraft; assessment: IncidentAssessment; ringkas: KelompokRingkas["komponen"][number];
}) {
  const a = assessment.perKomponen[c.id];
  const r = a?.result;
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-lg font-semibold">{KATEGORI_LABEL[c.kategori]}</h4>
        {c.keputusan === "ditaksir" ? (
          <div className="flex flex-wrap gap-2">
            {c.basis ? <Badge tone="info">{BASIS_LABEL[c.basis]}</Badge> : <Badge tone="notice">Basis belum dipilih</Badge>}
            <Badge tone={verificationOf(c) === "terverifikasi" ? "info" : "notice"}>
              {verificationOf(c) === "terverifikasi" ? "Terverifikasi" : "Keterangan pemilik"}
            </Badge>
          </div>
        ) : <Badge>Tidak ditaksir</Badge>}
      </div>
      {c.keputusan === "tidak_ditaksir" ? (
        <p>Alasan: {c.alasanTidakDitaksir || <span className="text-notice-fg">belum diisi</span>}</p>
      ) : r?.nilai ? (
        <>
          <RangeBlock range={r.nilai} />
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Nilai sebelum kejadian</dt>
              <dd className="tabular-nums">
                {formatRupiah(r.nilaiSebelum ?? 0)}{" "}
                <Badge tone={ringkas.sebelumManual ? "notice" : "neutral"}>{ringkas.sebelumManual ? "Diisi manual" : "Dihitung"}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-muted">Aset diselamatkan</dt>
              <dd className="tabular-nums">{ringkas.selamat ? `${formatRupiah(ringkas.selamat.tengah)} (rentang ${rangeText(ringkas.selamat)})` : "-"}</dd>
            </div>
          </dl>
          {a.kurang.includes("nilai_sebelum_kurang_dari_kerugian") ? (
            <p role="alert" className="rounded-lg bg-notice-bg p-2 text-sm text-notice-fg">
              Nilai sebelum kejadian lebih kecil dari kerugian. Periksa kembali luas, jumlah, atau nilai yang diisi.
            </p>
          ) : null}
          <details className="text-sm">
            <summary className="min-h-10 cursor-pointer py-2 text-primary">Lihat rincian rumus</summary>
            <ul className="space-y-2">
              {r.rincian?.map((l, i) => (
                <li key={i} className="rounded-lg bg-background p-3">
                  <p className="font-medium">{l.label}</p>
                  <p className="text-muted">{l.rumus}</p>
                  <p className="tabular-nums">
                    = {formatRupiah(l.nilai.min)} / {formatRupiah(l.nilai.tengah)} / {formatRupiah(l.nilai.max)}
                  </p>
                </li>
              ))}
            </ul>
          </details>
        </>
      ) : (
        <p className="text-muted">Data penilaian belum lengkap.</p>
      )}
      {c.nilaiPembanding !== null && r?.nilai ? (
        <p className="text-sm text-muted">
          Pembanding{c.sumberPembanding ? ` (${c.sumberPembanding})` : ""}: {formatRupiah(c.nilaiPembanding)} ·
          selisih dengan nilai tengah {formatRupiah(Math.abs(c.nilaiPembanding - r.nilai.tengah))}
        </p>
      ) : null}
    </Card>
  );
}

/**
 * Transparent, read-only presentation: building and contents are shown separately, each with a subtotal, and the
 * total sits below them. Indirect losses are shown only as a note and are not part of any figure.
 */
export function ResultView({
  components, assessment, taksirCepat, catatanTidakLangsung = "",
}: { components: ComponentDraft[]; assessment: IncidentAssessment; taksirCepat: boolean; catatanTidakLangsung?: string }) {
  const ringkasan = summarize(components, assessment.perKomponen);
  const adaNilai = ringkasan.total.jumlahDitaksir > 0;
  const byId = new Map(components.map((c) => [c.id, c]));

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Perkiraan kerugian materiil</h2>
      {taksirCepat ? <Badge tone="notice">Taksir cepat · wajib ditinjau validator</Badge> : null}
      {!adaNilai ? <Card><p className="text-muted">Belum ada komponen yang dapat dihitung.</p></Card> : null}

      {ringkasan.kelompok.map((g) => (
        <section key={g.kunci} aria-label={g.label} className="space-y-3">
          <Card className="space-y-3 border-primary/40">
            <h3 className="text-lg font-semibold">{g.label}</h3>
            {g.jumlahDitaksir > 0 ? <Figures s={g} /> : <p className="text-muted">Tidak ada komponen yang ditaksir pada kelompok ini.</p>}
          </Card>
          {g.komponen.map((k) => {
            const c = byId.get(k.id);
            return c ? <ComponentCard key={k.id} c={c} assessment={assessment} ringkas={k} /> : null;
          })}
        </section>
      ))}

      {adaNilai ? (
        <Card className="space-y-3 border-primary">
          <h3 className="text-xl font-semibold">Total kerugian materiil</h3>
          <Figures s={ringkasan.total} strong />
          <p className="text-sm text-muted">
            Total menjumlahkan semua kelompok di atas. Hasil berupa rentang. Aset diselamatkan = nilai sebelum kejadian
            dikurangi kerugian. Komponen yang sengaja tidak ditaksir tidak dihitung sebagai nol dan dicatat terpisah.
          </p>
        </Card>
      ) : null}

      {ringkasan.tidakDitaksir.length > 0 ? (
        <Card className="space-y-2">
          <h3 className="text-lg font-semibold">Tidak ditaksir (keputusan tercatat)</h3>
          <ul className="list-disc space-y-1 pl-5">
            {ringkasan.tidakDitaksir.map((t) => <li key={t.id}>{KATEGORI_LABEL[t.kategori]}: {t.alasan || "alasan belum diisi"}</li>)}
          </ul>
        </Card>
      ) : null}

      {catatanTidakLangsung.trim() !== "" ? (
        <Card className="space-y-2 bg-background">
          <h3 className="text-lg font-semibold">Kerugian tidak langsung (hanya dicatat)</h3>
          <p className="whitespace-pre-wrap">{catatanTidakLangsung}</p>
          <p className="text-sm text-muted">Catatan ini tidak termasuk dalam angka kerugian di atas.</p>
        </Card>
      ) : null}
    </div>
  );
}
