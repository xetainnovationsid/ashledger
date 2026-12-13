"use client";

import { Alert, Button, Card, CardHeader, Hint, NeedTag } from "@/components/ui";
import { DamagePicker, TINGKAT_LABEL } from "@/components/damage-picker";
import { assessComponent, KATEGORI_LABEL, type ComponentDraft } from "@/lib/calc/assess";
import { TINGKAT_ORDER } from "@/lib/calc/reference";
import type { TingkatKerusakan } from "@/lib/calc/types";
import type { StepProps } from "./types";

export function StepKerusakan({ k, update, reference }: StepProps) {
  const patch = (id: string, p: Partial<ComponentDraft>) =>
    update({ komponen: k.komponen.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const ditaksir = k.komponen.filter((c) => c.keputusan === "ditaksir");

  if (ditaksir.length === 0) {
    return (
      <Alert tone="neutral">
        Tidak ada komponen yang perlu dinilai tingkat kerusakannya. Lanjut ke hasil.
      </Alert>
    );
  }

  const setAllItems = (c: ComponentDraft, t: TingkatKerusakan) =>
    patch(c.id, { items: c.items.map((i) => ({ ...i, tingkat: t, persenManualBp: null })) });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-muted">
        <p>Pilih pita kerusakan yang paling mendekati kondisi di lapangan. Rentang persentase berasal dari tabel referensi.</p>
        <Hint>
          Nilai tengah pita dipakai bila Anda tidak mengisi persentase. Bila Anda dapat memperkirakan lebih tepat, isi
          persentase sendiri di dalam pita itu; hasil tetap berupa rentang. Jika ragu di antara dua pita, pilih yang lebih
          ringan dan tulis alasannya. Penilaian akan ditinjau validator sebelum menjadi nilai final.
        </Hint>
      </div>

      {ditaksir.map((c) => {
        const kurang = assessComponent(c, reference).kurang;
        return (
        <Card key={c.id} className="space-y-4">
          <CardHeader eyebrow="Tingkat Kerusakan" title={KATEGORI_LABEL[c.kategori]} />
          {c.kategori === "bangunan" ? (
            <div className="space-y-2">
              <p className="flex items-center gap-2 text-sm text-muted"><NeedTag need="wajib" /> Pilih satu tingkat kerusakan.</p>
              {kurang.includes("tingkat_kerusakan") ? (
                <p role="alert" className="rounded-lg border border-danger bg-danger-bg px-3 py-2 text-sm font-medium text-danger">
                  Tingkat kerusakan belum dipilih.
                </p>
              ) : null}
            <DamagePicker
              name={`tingkat-${c.id}`} reference={reference} value={c.tingkat} persenManualBp={c.persenManualBp}
              onChange={(t) => patch(c.id, { tingkat: t, persenManualBp: null })}
              onPersenChange={(bp) => patch(c.id, { persenManualBp: bp })}
            />
            </div>
          ) : c.items.length === 0 ? (
            <p className="text-muted">Belum ada item. Kembali ke langkah sebelumnya untuk menambah item.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted">Samakan semua item:</span>
                {TINGKAT_ORDER.map((t) => (
                  <Button key={t} variant="secondary" size="sm" onClick={() => setAllItems(c, t)}>{TINGKAT_LABEL[t]}</Button>
                ))}
              </div>
              {c.items.map((it) => (
                <div key={it.id} className="space-y-2 rounded-xl border border-border/80 bg-background/60 p-4">
                  <p className="font-medium">{it.nama || "Item tanpa nama"} <span className="font-normal text-muted">· {it.jumlah} unit</span></p>
                  {kurang.includes(`tingkat:${it.id}`) ? (
                    <p role="alert" className="text-sm font-medium text-danger">Tingkat kerusakan item ini belum dipilih.</p>
                  ) : null}
                  <DamagePicker
                    compact name={`tingkat-${it.id}`} reference={reference} value={it.tingkat} persenManualBp={it.persenManualBp}
                    onChange={(t) => patch(c.id, { items: c.items.map((i) => (i.id === it.id ? { ...i, tingkat: t, persenManualBp: null } : i)) })}
                    onPersenChange={(bp) => patch(c.id, { items: c.items.map((i) => (i.id === it.id ? { ...i, persenManualBp: bp } : i)) })}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>
        );
      })}
    </div>
  );
}
