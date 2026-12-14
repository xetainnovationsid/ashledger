"use client";

import { Alert, Badge, Button, Card, CardHeader, Field, inputClass, selectClass, textareaClass } from "@/components/ui";
import { DatePicker } from "@/components/ui/date-time-picker";
import { NarasiCard } from "@/components/narasi-card";
import { PhotoSection } from "@/components/photo-section";
import { ResultView } from "@/components/result-view";
import {
  assessIncident, BASIS_TIDAK_TERVERIFIKASI, KATEGORI_LABEL, verificationOf,
  type BasisPenilaian, type ComponentDraft,
} from "@/lib/calc/assess";
import { fieldWajibBelumLengkap } from "@/lib/schemas/kejadian";
import { validateNilaiSebelum } from "@/lib/schemas/komponen";
import { BASIS_HINT, BASIS_LABEL } from "@/lib/labels";
import { formatRupiah, MAX_RUPIAH_ENTRY } from "@/lib/money";
import { describeBelumSiap, describeWajibKosong } from "./messages";
import { NumberInput } from "./number-input";
import type { StepProps } from "./types";

const BASIS_ORDER: BasisPenilaian[] = [
  "verifikasi_lapangan", "dokumen_pemilik", "data_asuransi", "penilai_independen", "taksiran_cepat", "keterangan_pemilik",
];

export function StepHasil({ k, update, reference }: StepProps) {
  const assessment = assessIncident(k.jenisObjek, k.komponen, reference);
  const patch = (id: string, p: Partial<ComponentDraft>) =>
    update({ komponen: k.komponen.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const ditaksir = k.komponen.filter((c) => c.keputusan === "ditaksir");
  const wajibKosong = fieldWajibBelumLengkap(k);

  return (
    <div className="space-y-6">
      <ResultView components={k.komponen} assessment={assessment} taksirCepat={k.taksirCepat} catatanTidakLangsung={k.catatanTidakLangsung} />
      <NarasiCard k={k} assessment={assessment} />

      {ditaksir.length > 0 ? (
        <Card className="space-y-6">
          <CardHeader
            eyebrow="Langkah 4 · Dasar Nilai"
            title="Basis penilaian"
            description="Catat dasar setiap nilai. Penanda “terverifikasi” hanya dapat dipakai bila ada dukungan selain keterangan pemilik."
          />
          {ditaksir.map((c) => {
            const basisOptions = k.taksirCepat ? (["taksiran_cepat"] as BasisPenilaian[]) : BASIS_ORDER;
            const locked = c.basis !== null && BASIS_TIDAK_TERVERIFIKASI.includes(c.basis);
            const tengah = assessment.perKomponen[c.id]?.result?.nilai?.tengah;
            return (
              <div key={c.id} className="space-y-4 border-t border-border pt-4 first:border-0 first:pt-0">
                <h3 className="text-lg font-semibold">{KATEGORI_LABEL[c.kategori]}</h3>
                <Field label="Basis penilaian" htmlFor={`basis-${c.id}`} need="wajib" error={!k.taksirCepat && !c.basis ? "Pilih dasar nilai yang dipakai." : undefined} hint={c.basis ? BASIS_HINT[c.basis] : "Pilih dasar nilai yang dipakai."}>
                  <select
                    id={`basis-${c.id}`} className={selectClass} value={k.taksirCepat ? "taksiran_cepat" : (c.basis ?? "")}
                    onChange={(e) => patch(c.id, { basis: (e.target.value || null) as BasisPenilaian | null })}
                  >
                    {k.taksirCepat ? null : <option value="">Pilih basis</option>}
                    {basisOptions.map((b) => <option key={b} value={b}>{BASIS_LABEL[b]}</option>)}
                  </select>
                </Field>
                <label className={`flex items-start gap-3 ${locked || !c.basis ? "opacity-60" : "cursor-pointer"}`}>
                  <input
                    type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" disabled={locked || !c.basis}
                    checked={verificationOf(c) === "terverifikasi"} onChange={(e) => patch(c.id, { terverifikasi: e.target.checked })}
                  />
                  <span className="text-sm">
                    Nilai ini terverifikasi (ada nota, dokumen, atau pemeriksaan langsung).{" "}
                    <Badge tone={verificationOf(c) === "terverifikasi" ? "info" : "notice"}>
                      {verificationOf(c) === "terverifikasi" ? "Terverifikasi" : "Keterangan pemilik"}
                    </Badge>
                  </span>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Sumber pembanding" htmlFor={`sp-${c.id}`} need="opsional" hint="Opsional. Contoh: nilai pertanggungan polis, atau laporan penilai aset.">
                    <input id={`sp-${c.id}`} className={inputClass} value={c.sumberPembanding} onChange={(e) => patch(c.id, { sumberPembanding: e.target.value })} />
                  </Field>
                  <Field label="Nilai pembanding" htmlFor={`np-${c.id}`} need="opsional">
                    <NumberInput id={`np-${c.id}`} integer max={MAX_RUPIAH_ENTRY} maxLabel="Rp 100 miliar" value={c.nilaiPembanding} onChange={(v) => patch(c.id, { nilaiPembanding: v })} suffix="Rp" />
                  </Field>
                </div>
                {tengah !== undefined && c.nilaiPembanding !== null ? (
                  <p className="text-sm text-muted">Selisih pembanding dengan nilai tengah: {formatRupiah(Math.abs(c.nilaiPembanding - tengah))}</p>
                ) : null}
                <Field
                  label="Nilai sebelum kejadian (opsional)" htmlFor={`sebelum-${c.id}`}
                  error={validateNilaiSebelum(c.nilaiSebelumManual) ?? undefined}
                  hint="Dihitung otomatis dari data di atas. Isi hanya bila ada angka yang lebih tepat, misalnya dari nota, dokumen, atau laporan penilai. Aset diselamatkan = nilai sebelum kejadian dikurangi kerugian."
                >
                  <NumberInput
                    id={`sebelum-${c.id}`} integer max={MAX_RUPIAH_ENTRY} maxLabel="Rp 100 miliar" value={c.nilaiSebelumManual} suffix="Rp"
                    placeholder={assessment.perKomponen[c.id]?.result?.nilaiSebelum !== undefined && !c.nilaiSebelumManual
                      ? String(assessment.perKomponen[c.id]?.result?.nilaiSebelum) : undefined}
                    onChange={(v) => patch(c.id, { nilaiSebelumManual: v })}
                  />
                </Field>
                {c.nilaiSebelumManual !== null ? (
                  <p className="text-sm text-muted">
                    Memakai angka yang Anda isi ({formatRupiah(c.nilaiSebelumManual)}); perubahan ini tercatat di riwayat.{" "}
                    <Button variant="ghost" className="min-h-10 px-2" onClick={() => patch(c.id, { nilaiSebelumManual: null })}>Pakai nilai hitung</Button>
                  </p>
                ) : null}
              </div>
            );
          })}
        </Card>
      ) : null}

      <Card className="space-y-4">
        <CardHeader eyebrow="Langkah 4 · Catatan" title="Kerugian tidak langsung dan tindak lanjut" />
        <Field
          label="Kerugian tidak langsung (dicatat, tidak dihitung)" htmlFor="tidak-langsung"
          error={k.catatanTidakLangsung.length > 2000 ? "Catatan paling banyak 2000 karakter." : undefined}
          hint="Contoh: gangguan usaha, biaya tempat tinggal sementara. Hanya dicatat sebagai keterangan dan tidak masuk ke angka kerugian maupun total."
        >
          <textarea
            id="tidak-langsung" rows={3} className={textareaClass} value={k.catatanTidakLangsung}
            onChange={(e) => update({ catatanTidakLangsung: e.target.value })}
          />
        </Field>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" checked={k.pendataanBerlanjut}
            onChange={(e) => update({ pendataanBerlanjut: e.target.checked, tindakLanjutTanggal: e.target.checked ? k.tindakLanjutTanggal : null })}
          />
          <span>
            <span className="block font-medium">Kerugian masih dalam pendataan</span>
            <span className="block text-sm text-muted">Record berstatus “Dalam pendataan” dan diingatkan sampai nilai final terisi.</span>
          </span>
        </label>
        {k.pendataanBerlanjut ? (
          <Field label="Tanggal tindak lanjut" htmlFor="tl" error={k.tindakLanjutTanggal ? undefined : "Tentukan tanggal pengingat."}>
            <DatePicker id="tl" clearable value={k.tindakLanjutTanggal ?? ""} onChange={(v) => update({ tindakLanjutTanggal: v || null })} />
          </Field>
        ) : null}
      </Card>

      <PhotoSection kejadianId={k.id} components={k.komponen} editable />

      {wajibKosong.length > 0 ? (
        <Alert tone="notice" title="Kolom wajib belum lengkap">
          {describeWajibKosong(wajibKosong)}
        </Alert>
      ) : null}
      {assessment.belumSiap.length > 0 ? (
        <Alert tone="info" title="Yang perlu dilengkapi sebelum diajukan">
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
            {assessment.belumSiap.map((m) => (
              <li key={m}>{describeBelumSiap(m, k.komponen, (cid) => assessment.perKomponen[cid]?.kurang ?? [])}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
    </div>
  );
}
