"use client";

import { Badge, Button, Card, Field, Hint } from "@/components/ui";
import type { ComponentDraft, ItemDraft } from "@/lib/calc/assess";
import { newId } from "@/lib/db/local";
import { findMarket, quoteLand, titleCase } from "@/lib/land-reference";
import { formatRupiah } from "@/lib/money";
import { NumberInput } from "./number-input";
import type { StepProps } from "./types";

const perM2 = (n: number) => `${formatRupiah(n)}/m²`;

function Price({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
      {note ? <dd className="text-xs text-muted">{note}</dd> : null}
    </div>
  );
}

/**
 * Shows the reference land price of the location chosen in step 1 (kecamatan and kelurahan), so the officer does not
 * have to pick a building class for land. The value range is area × NJOP, with the kecamatan's market price as the
 * upper bound. "Pakai" copies the middle value into the item list; the damage level is still chosen as for any item.
 */
export function LandReferenceCard({
  c, k, onChange,
}: {
  c: ComponentDraft;
  k: StepProps["k"];
  onChange: (patch: Partial<ComponentDraft>) => void;
}) {
  const kecamatan = k.kecamatan.trim();
  const kelurahan = k.kelurahan.trim();
  const quote = quoteLand(kecamatan, kelurahan, c.luasM2);
  const market = quote?.market ?? findMarket(kecamatan);

  if (!kecamatan) {
    return (
      <Card className="space-y-1 bg-background/60">
        <p className="font-medium">Harga tanah referensi</p>
        <p className="text-sm text-muted">Pilih kecamatan dan kelurahan di langkah Kejadian untuk melihat harga tanah per m².</p>
      </Card>
    );
  }

  const use = () => {
    if (!quote?.nilai || c.luasM2 === null) return;
    const item: ItemDraft = {
      id: c.items[0]?.id ?? newId(),
      nama: `Lahan ${c.luasM2} m² (NJOP Kel. ${titleCase(quote.price.kelurahan)}, Kec. ${titleCase(quote.price.kecamatan)})`,
      jumlah: 1, nilaiPasarSatuan: quote.nilai.tengah, tingkat: c.items[0]?.tingkat ?? null,
      persenManualBp: c.items[0]?.persenManualBp ?? null, terverifikasi: false,
    };
    onChange({ items: [item, ...c.items.slice(1)] });
  };

  return (
    <Card className="space-y-4 bg-background/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">Harga tanah referensi</p>
          <p className="text-sm text-muted">
            {kelurahan ? `Kelurahan ${kelurahan}, ` : ""}Kecamatan {kecamatan}
          </p>
        </div>
        {quote?.sumber.status === "tervalidasi DPKP" ? (
          <Badge tone="success">Tervalidasi DPKP</Badge>
        ) : (
          <Badge tone="notice">Perlu divalidasi DPKP</Badge>
        )}
      </div>

      {quote ? (
        <dl className="grid gap-4 sm:grid-cols-3">
          <Price label="NJOP rendah (P25)" value={perM2(quote.price.njopP25)} />
          <Price label="NJOP tengah" value={perM2(quote.price.njopMedian)} />
          <Price label="NJOP tinggi (P75)" value={perM2(quote.price.njopP75)} />
        </dl>
      ) : (
        <p className="text-sm text-muted">
          {kelurahan
            ? `NJOP untuk kelurahan “${kelurahan}” belum ada di referensi.`
            : "Pilih kelurahan di langkah Kejadian untuk melihat NJOP per kelurahan."}
        </p>
      )}

      {market ? (
        <div className="text-sm">
          <span className="text-muted">Harga pasar kecamatan (iklan, batas atas): </span>
          <span className="font-medium tabular-nums">{perM2(market.p10)} sampai {perM2(market.p90)}</span>
          <span className="text-muted"> · {market.jumlahSampel} iklan</span>
          <Hint>Harga tawaran dari iklan tanah, bukan harga transaksi. Hanya dipakai untuk batas atas rentang.</Hint>
        </div>
      ) : null}

      {quote ? (
        <>
          <Field label="Luas lahan" htmlFor={`luas-lahan-${c.id}`} need="wajib" hint="Luas lahan yang terdampak, dalam m².">
            <NumberInput id={`luas-lahan-${c.id}`} value={c.luasM2} onChange={(v) => onChange({ luasM2: v })} suffix="m²" />
          </Field>
          {quote.nilai ? (
            <div className="space-y-2 rounded-xl border border-border/80 p-4">
              <p className="text-sm text-muted">Nilai lahan sebelum kejadian</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatRupiah(quote.nilai.min)} sampai {formatRupiah(quote.nilai.max)}
              </p>
              <p className="text-sm text-muted">Nilai tengah {formatRupiah(quote.nilai.tengah)}</p>
              <p className="text-xs leading-relaxed text-muted">{quote.rincian[0]?.rumus}</p>
              <Button variant="secondary" onClick={use}>Pakai nilai tengah sebagai nilai lahan</Button>
            </div>
          ) : null}
          <p className="text-xs text-muted">
            Sumber NJOP: {quote.sumber.njop}. Sumber pasar: {quote.sumber.pasar ?? "-"}. Versi referensi: {quote.sumber.versi}.
          </p>
        </>
      ) : null}
    </Card>
  );
}
