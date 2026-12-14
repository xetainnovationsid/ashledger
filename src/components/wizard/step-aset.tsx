"use client";

import { Badge, Button, Card, CardHeader, cn, Field, Hint, inputClass, selectClass, textareaClass } from "@/components/ui";
import {
  assessComponent, emptyComponent, KATEGORI_LABEL, type ComponentDraft, type ItemDraft, type KategoriAset,
} from "@/lib/calc/assess";
import { findRule } from "@/lib/calc/required-rules";
import { rulesOf } from "@/lib/calc/reference";
import { newId } from "@/lib/db/local";
import { formatRupiah, MAX_RUPIAH_ENTRY } from "@/lib/money";
import { LandReferenceCard } from "./land-reference-card";
import { NumberInput } from "./number-input";
import type { StepProps } from "./types";

/** Categories normally relevant to each object type. Others stay available via "Kategori lain". */
export function suggestedCategories(jenisObjek: string): KategoriAset[] {
  if (jenisObjek === "bangunan_industri") return ["bangunan", "isi_bangunan", "mesin", "stok"];
  if (jenisObjek === "bangunan_umum_dagang") return ["bangunan", "isi_bangunan", "stok", "mesin"];
  if (jenisObjek.startsWith("bangunan")) return ["bangunan", "isi_bangunan"];
  if (jenisObjek.startsWith("kendaraan")) return ["kendaraan"];
  if (jenisObjek === "non_bangunan_alang_alang") return ["lahan"];
  if (jenisObjek === "non_bangunan_sampah") return ["sampah"];
  return ["lainnya"];
}

const ALL_CATEGORIES = Object.keys(KATEGORI_LABEL) as KategoriAset[];

const ITEM_EXAMPLE: Partial<Record<KategoriAset, string>> = {
  isi_bangunan: "Contoh: Lemari kayu · 2 unit · Rp1.500.000 per unit.",
  kendaraan: "Contoh: Sepeda motor · 1 unit · nilai pasar saat ini sebelum terbakar.",
  mesin: "Contoh: Mesin jahit · 3 unit · nilai pasar bekas yang setara.",
  stok: "Contoh: Beras 25 kg · 10 karung · harga beli per karung.",
};

function newItem(): ItemDraft {
  return { id: newId(), nama: "", jumlah: 1, nilaiPasarSatuan: 0, tingkat: null, persenManualBp: null, terverifikasi: false };
}

const WAJIB_ISI = "Wajib diisi.";

function ItemEditor({ c, kurang, onChange }: { c: ComponentDraft; kurang: string[]; onChange: (patch: Partial<ComponentDraft>) => void }) {
  const setItem = (id: string, patch: Partial<ItemDraft>) =>
    onChange({ items: c.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm text-muted">
        {ITEM_EXAMPLE[c.kategori] ?? "Isi nama, jumlah, dan nilai pasar per unit sebelum kejadian."}
        <Hint>Nilai pasar adalah harga barang sejenis dalam kondisi serupa sebelum kejadian, bukan harga baru. Lampirkan nota atau foto bila ada.</Hint>
      </p>
      {c.items.map((it, idx) => (
        <div key={it.id} className="space-y-3 rounded-xl border border-border/80 bg-background/60 p-4">
          <Field label={`Item ${idx + 1}`} htmlFor={`nama-${it.id}`} need="wajib" error={kurang.includes(`nama_item:${it.id}`) ? WAJIB_ISI : undefined}>
            <input id={`nama-${it.id}`} className={inputClass} value={it.nama} onChange={(e) => setItem(it.id, { nama: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Jumlah" htmlFor={`jml-${it.id}`} need="wajib" error={kurang.includes(`jumlah:${it.id}`) ? "Isi jumlah lebih dari 0." : undefined}>
              <NumberInput id={`jml-${it.id}`} integer value={it.jumlah} onChange={(v) => setItem(it.id, { jumlah: v ?? 0 })} />
            </Field>
            <Field label="Nilai pasar per unit" htmlFor={`nilai-${it.id}`} need="wajib" error={kurang.includes(`nilai:${it.id}`) ? "Isi nilai pasar lebih dari 0." : undefined}>
              <NumberInput id={`nilai-${it.id}`} integer max={MAX_RUPIAH_ENTRY} maxLabel="Rp 100 miliar" value={it.nilaiPasarSatuan || null} onChange={(v) => setItem(it.id, { nilaiPasarSatuan: v ?? 0 })} suffix="Rp" />
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" checked={it.terverifikasi} onChange={(e) => setItem(it.id, { terverifikasi: e.target.checked })} />
            <span className="text-sm">
              Didukung nota, dokumen, atau pemeriksaan langsung.{" "}
              <Badge tone={it.terverifikasi ? "info" : "notice"}>{it.terverifikasi ? "Terverifikasi" : "Keterangan pemilik"}</Badge>
            </span>
          </label>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Nilai sebelum kejadian: {formatRupiah(it.jumlah * it.nilaiPasarSatuan)}</span>
            <Button variant="ghost" className="min-h-10 px-3" onClick={() => onChange({ items: c.items.filter((i) => i.id !== it.id) })}>
              Hapus item
            </Button>
          </div>
        </div>
      ))}
      <Button variant="secondary" onClick={() => onChange({ items: [...c.items, newItem()] })}>Tambah item</Button>
    </div>
  );
}

function ComponentCard({
  c, k, reference, onChange, onRemove,
}: {
  c: ComponentDraft; k: StepProps["k"]; reference: StepProps["reference"];
  onChange: (patch: Partial<ComponentDraft>) => void; onRemove: () => void;
}) {
  const rule = findRule(rulesOf(reference), k.jenisObjek);
  // The same completeness check the submit button uses, so a red field always means "this is what blocks submitting".
  const kurang = assessComponent(c, reference).kurang;
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{KATEGORI_LABEL[c.kategori]}</h3>
        <div className="flex items-center gap-2">
          {rule ? <Badge tone="info">{rule.kewajiban === "wajib" ? "Taksiran wajib untuk jenis objek ini" : "Taksiran opsional"}</Badge> : null}
          <Button variant="ghost" className="min-h-10 px-3" onClick={onRemove}>Hapus</Button>
        </div>
      </div>

      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Keputusan penilaian</legend>
        {(["ditaksir", "tidak_ditaksir"] as const).map((v) => (
          <label key={v} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors ${c.keputusan === v ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border bg-background/50 hover:border-foreground/35"}`}>
            <input type="radio" name={`keputusan-${c.id}`} className="size-5 accent-[var(--primary)]" checked={c.keputusan === v} onChange={() => onChange({ keputusan: v })} />
            {v === "ditaksir" ? "Ditaksir" : "Tidak ditaksir"}
          </label>
        ))}
      </fieldset>

      {c.keputusan === "tidak_ditaksir" ? (
        <Field label="Alasan tidak ditaksir" htmlFor={`alasan-${c.id}`} need="wajib" error={kurang.includes("alasan_tidak_ditaksir") ? "Tulis alasan mengapa komponen ini tidak ditaksir." : undefined} hint="Kekosongan dicatat sebagai keputusan, bukan data yang hilang. Contoh: lahan terbuka tanpa nilai ekonomi yang tercatat.">
          <textarea id={`alasan-${c.id}`} rows={3} className={textareaClass} value={c.alasanTidakDitaksir} onChange={(e) => onChange({ alasanTidakDitaksir: e.target.value })} />
        </Field>
      ) : c.kategori === "bangunan" ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Luas terdampak" htmlFor={`luas-${c.id}`} need="wajib" error={kurang.includes("luas") ? "Isi luas lebih dari 0 m²." : undefined} hint="Bagian bangunan yang rusak, dalam m². Contoh: 2 lantai × 40 m² = 80 m².">
              <NumberInput id={`luas-${c.id}`} value={c.luasM2} onChange={(v) => onChange({ luasM2: v })} suffix="m²" />
            </Field>
            <Field label="Perkiraan umur bangunan" htmlFor={`umur-${c.id}`} need="wajib" error={kurang.includes("umur_bangunan") ? WAJIB_ISI : undefined} hint="Tahun sejak dibangun. Bila tidak pasti, tanyakan pemilik atau tetangga, dan catat sebagai perkiraan.">
              <NumberInput id={`umur-${c.id}`} integer value={c.umurTahun} onChange={(v) => onChange({ umurTahun: v })} suffix="tahun" />
            </Field>
          </div>
          <Field label="Kelas bangunan" htmlFor={`kelas-${c.id}`} need="wajib" error={kurang.includes("kelas_bangunan") ? "Pilih salah satu kelas bangunan." : undefined} hint="Pilih kelas yang paling mendekati. Harga satuan berasal dari tabel referensi (perlu divalidasi DPKP).">
            <select id={`kelas-${c.id}`} className={selectClass} value={c.kelasBangunan ?? ""} onChange={(e) => onChange({ kelasBangunan: e.target.value || null })}>
              <option value="">Pilih kelas</option>
              {reference.hargaSatuan.map((h) => <option key={h.kelas} value={h.kelas}>{h.kelas} · {formatRupiah(h.hargaPerM2)}/m²</option>)}
            </select>
          </Field>
        </div>
      ) : (
        <>
          {c.kategori === "lahan" ? <LandReferenceCard c={c} k={k} onChange={onChange} /> : null}
          <ItemEditor c={c} kurang={kurang} onChange={onChange} />
        </>
      )}
    </Card>
  );
}

export function StepAset({ k, update, reference }: StepProps) {
  const suggested = suggestedCategories(k.jenisObjek);
  const present = new Set(k.komponen.map((c) => c.kategori));

  const add = (kategori: KategoriAset) => update({ komponen: [...k.komponen, { ...emptyComponent(newId(), kategori), luasM2: kategori === "bangunan" ? k.luasTerdampakM2 : null }] });
  const patch = (id: string, p: Partial<ComponentDraft>) => update({ komponen: k.komponen.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const remove = (id: string) => update({ komponen: k.komponen.filter((c) => c.id !== id) });

  /** Guided inventory for small businesses that keep no stock or asset records. */
  const startInventory = () => {
    const wanted: KategoriAset[] = ["stok", "mesin", "bangunan"];
    const extra = wanted.filter((w) => !present.has(w)).map((w) => ({ ...emptyComponent(newId(), w), luasM2: w === "bangunan" ? k.luasTerdampakM2 : null }));
    update({ komponen: [...k.komponen, ...extra] });
  };

  const missing = suggested.filter((s) => !present.has(s));
  const others = ALL_CATEGORIES.filter((a) => !present.has(a) && !missing.includes(a));

  return (
    <div className="space-y-6">
      <p className="text-muted">
        Tambahkan setiap kelompok aset yang terdampak. Jika suatu kelompok sengaja tidak ditaksir, catat keputusan dan alasannya.
      </p>

      {k.jenisObjek === "bangunan_umum_dagang" || k.jenisObjek === "bangunan_industri" ? (
        <Card className="space-y-3 bg-background/80">
          <CardHeader eyebrow="Bantuan Pendataan" title="Usaha kecil tanpa catatan stok dan aset?" />
          <p className="text-sm text-muted">
            Inventaris terpandu membuat tiga bagian sekaligus: stok barang, mesin dan peralatan, serta bangunan. Tanyakan
            kepada pemilik: barang dagangan apa saja, peralatan kerja, perabot, dan kendaraan usaha. Tandai setiap item
            sebagai terverifikasi hanya bila ada nota, dokumen, atau pemeriksaan langsung; selebihnya tercatat sebagai
            keterangan pemilik. Foto nota dapat dilampirkan di langkah terakhir.
          </p>
          <Button variant="secondary" onClick={startInventory} disabled={wanted(present)}>
            Mulai inventaris terpandu
          </Button>
        </Card>
      ) : null}

      <div className="space-y-4">
        {k.komponen.map((c) => (
          <ComponentCard key={c.id} c={c} k={k} reference={reference} onChange={(p) => patch(c.id, p)} onRemove={() => remove(c.id)} />
        ))}
        {k.komponen.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-muted">Belum ada komponen.</p> : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {missing.map((m) => <Button key={m} variant="secondary" onClick={() => add(m)}>Tambah {KATEGORI_LABEL[m].toLowerCase()}</Button>)}
        {others.length > 0 ? (
          <select
            aria-label="Kategori lain" className={cn(selectClass, "w-auto")} value=""
            onChange={(e) => { if (e.target.value) add(e.target.value as KategoriAset); }}
          >
            <option value="">Kategori lain…</option>
            {others.map((o) => <option key={o} value={o}>{KATEGORI_LABEL[o]}</option>)}
          </select>
        ) : null}
      </div>
    </div>
  );
}

const wanted = (present: Set<KategoriAset>) => ["stok", "mesin", "bangunan"].every((w) => present.has(w as KategoriAset));
