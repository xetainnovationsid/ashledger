import { Badge, Card } from "@/components/ui";
import type { IncidentAssessment } from "@/lib/calc/assess";
import { KATEGORI_LABEL, verificationOf, type ComponentDraft } from "@/lib/calc/assess";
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

/** Transparent, read-only presentation of the computed ranges and formulas. */
export function ResultView({
  components, assessment, taksirCepat,
}: { components: ComponentDraft[]; assessment: IncidentAssessment; taksirCepat: boolean }) {
  const total = assessment.total && assessment.total.jumlahDitaksir > 0 ? assessment.total : null;
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Perkiraan total kerugian materiil</h2>
        {total ? <RangeBlock range={total.total} large /> : <p className="text-muted">Belum ada komponen yang dapat dihitung.</p>}
        <p className="text-sm text-muted">
          Hasil berupa rentang. Komponen yang sengaja tidak ditaksir tidak dihitung sebagai nol dan dicatat terpisah.
        </p>
        {taksirCepat ? <Badge tone="notice">Taksir cepat · wajib ditinjau validator</Badge> : null}
      </Card>

      {components.map((c) => {
        const a = assessment.perKomponen[c.id];
        const r = a?.result;
        return (
          <Card key={c.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">{KATEGORI_LABEL[c.kategori]}</h3>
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
      })}
    </div>
  );
}
