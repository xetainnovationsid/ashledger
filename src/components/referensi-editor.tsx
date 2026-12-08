"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TINGKAT_LABEL } from "@/components/damage-picker";
import { NumberInput } from "@/components/wizard/number-input";
import { Badge, Button, buttonClass, Card, Field, inputClass, selectClass } from "@/components/ui";
import {
  bpToPercent, JENIS_OBJEK_LIST, percentToBp, validateReference, type ReferenceData, type StatusReferensi,
} from "@/lib/calc/reference";
import type { Kewajiban } from "@/lib/calc/types";
import { useActor } from "@/lib/db/hooks";
import { db, WorkflowError, type RefVersiLocal } from "@/lib/db/local";
import { activateVersion, deleteVersion, saveVersion } from "@/lib/db/reference-store";
import { cleanVersionLabel, jenisLabel } from "@/lib/labels";

const STATUS_OPTIONS: { value: StatusReferensi; label: string }[] = [
  { value: "perlu_divalidasi", label: "Perlu divalidasi DPKP" },
  { value: "tervalidasi", label: "Tervalidasi" },
];

function StatusSelect({ value, onChange, id }: { value: StatusReferensi; onChange: (v: StatusReferensi) => void; id: string }) {
  return (
    <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value as StatusReferensi)}>
      {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function SourceFields({ id, sumber, status, onSumber, onStatus }: {
  id: string; sumber: string; status: StatusReferensi; onSumber: (v: string) => void; onStatus: (v: StatusReferensi) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Sumber" htmlFor={`${id}-sumber`}>
        <input id={`${id}-sumber`} className={inputClass} value={sumber} onChange={(e) => onSumber(e.target.value)} placeholder="Dokumen atau pihak yang menjadi dasar" />
      </Field>
      <Field label="Status" htmlFor={`${id}-status`}>
        <StatusSelect id={`${id}-status`} value={status} onChange={onStatus} />
      </Field>
    </div>
  );
}

export function ReferensiEditor({ id }: { id: string }) {
  const version = useLiveQuery(() => db().refVersi.get(id), [id], null);
  if (version === null) return <p className="text-muted">Memuat…</p>;
  if (!version) {
    return (
      <div className="space-y-4">
        <p>Versi referensi tidak ditemukan.</p>
        <Link href="/admin/referensi" className={buttonClass("secondary")}>Kembali</Link>
      </div>
    );
  }
  return <Editor key={version.id} initial={version} />;
}

function Editor({ initial }: { initial: RefVersiLocal }) {
  const router = useRouter();
  const { actor } = useActor();
  const [meta, setMeta] = useState({ label: initial.label, sumber: initial.sumber, catatan: initial.catatan, status: initial.status });
  const [data, setData] = useState<ReferenceData>(() => structuredClone(initial.data));
  const [messages, setMessages] = useState<string[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = initial.terkunci;

  if (!actor) return <p className="text-muted">Memuat…</p>;

  const setRow = <K extends "hargaSatuan" | "depresiasi" | "kerusakan" | "aturan">(key: K, i: number, patch: Partial<ReferenceData[K][number]>) =>
    setData((d) => ({ ...d, [key]: d[key].map((r, idx) => (idx === i ? { ...r, ...patch } : r)) }));

  const full = (): ReferenceData => ({ ...data, versi: { ...data.versi, label: meta.label, sumber: meta.sumber, status: meta.status } });

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMessages([]);
    setInfo(null);
    try {
      await fn();
    } catch (e) {
      setMessages([e instanceof WorkflowError ? e.message : "Tindakan belum berhasil."]);
    } finally {
      setBusy(false);
    }
  };

  const save = () => saveVersion(initial.id, { ...meta, data: full() }, actor);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {initial.aktif ? <Badge tone="info">Aktif</Badge> : null}
        {locked ? <Badge>Terkunci</Badge> : <Badge tone="notice">Draf, dapat diubah</Badge>}
        <Badge tone={meta.status === "tervalidasi" ? "info" : "notice"}>{meta.status === "tervalidasi" ? "Tervalidasi" : "Perlu divalidasi DPKP"}</Badge>
      </div>
      {locked ? (
        <p className="rounded-lg bg-background p-3 text-muted">
          Versi ini sudah pernah diaktifkan sehingga tidak dapat diubah. Catatan yang memakainya tetap merujuk ke nilai di sini.
          Untuk mengubah nilai, buat versi baru dari daftar versi.
        </p>
      ) : null}

      <fieldset disabled={locked || busy} className="space-y-6 disabled:opacity-80">
        <Card className="space-y-4">
          <h2 className="text-xl font-semibold">Informasi versi</h2>
          <Field label="Label versi" htmlFor="m-label"><input id="m-label" className={inputClass} value={locked ? cleanVersionLabel(meta.label) : meta.label} onChange={(e) => setMeta({ ...meta, label: e.target.value })} /></Field>
          <SourceFields id="m" sumber={meta.sumber} status={meta.status} onSumber={(v) => setMeta({ ...meta, sumber: v })} onStatus={(v) => setMeta({ ...meta, status: v })} />
          <Field label="Catatan" htmlFor="m-cat"><textarea id="m-cat" rows={2} className={inputClass + " py-2"} value={meta.catatan} onChange={(e) => setMeta({ ...meta, catatan: e.target.value })} /></Field>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-xl font-semibold">Harga satuan bangunan per m²</h2>
          {data.hargaSatuan.map((h, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-border p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kelas bangunan" htmlFor={`h${i}-kelas`}><input id={`h${i}-kelas`} className={inputClass} value={h.kelas} onChange={(e) => setRow("hargaSatuan", i, { kelas: e.target.value })} /></Field>
                <Field label="Harga per m²" htmlFor={`h${i}-harga`}><NumberInput id={`h${i}-harga`} integer value={h.hargaPerM2} onChange={(v) => setRow("hargaSatuan", i, { hargaPerM2: v ?? 0 })} suffix="Rp" /></Field>
              </div>
              <SourceFields id={`h${i}`} sumber={h.sumber} status={h.status} onSumber={(v) => setRow("hargaSatuan", i, { sumber: v })} onStatus={(v) => setRow("hargaSatuan", i, { status: v })} />
              <Button variant="ghost" className="min-h-10 px-3" onClick={() => setData((d) => ({ ...d, hargaSatuan: d.hargaSatuan.filter((_, x) => x !== i) }))}>Hapus kelas</Button>
            </div>
          ))}
          <Button variant="secondary" onClick={() => setData((d) => ({ ...d, hargaSatuan: [...d.hargaSatuan, { kelas: "", hargaPerM2: 0, sumber: "", status: "perlu_divalidasi" }] }))}>Tambah kelas</Button>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-xl font-semibold">Faktor depresiasi menurut umur</h2>
          <p className="text-sm text-muted">Rentang umur harus berurutan tanpa celah dan tumpang tindih; rentang terakhir tanpa batas atas.</p>
          {data.depresiasi.map((d, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-border p-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Umur dari (tahun)" htmlFor={`d${i}-min`}><NumberInput id={`d${i}-min`} integer value={d.umurMin} onChange={(v) => setRow("depresiasi", i, { umurMin: v ?? 0 })} /></Field>
                <Field label="Sampai (kosong = tanpa batas)" htmlFor={`d${i}-max`}><NumberInput id={`d${i}-max`} integer value={d.umurMax} onChange={(v) => setRow("depresiasi", i, { umurMax: v })} /></Field>
                <Field label="Faktor" htmlFor={`d${i}-f`}><NumberInput id={`d${i}-f`} value={bpToPercent(d.faktorBp)} onChange={(v) => setRow("depresiasi", i, { faktorBp: percentToBp(v ?? 0) })} suffix="%" /></Field>
              </div>
              <SourceFields id={`d${i}`} sumber={d.sumber} status={d.status} onSumber={(v) => setRow("depresiasi", i, { sumber: v })} onStatus={(v) => setRow("depresiasi", i, { status: v })} />
              <Button variant="ghost" className="min-h-10 px-3" onClick={() => setData((x) => ({ ...x, depresiasi: x.depresiasi.filter((_, k) => k !== i) }))}>Hapus rentang</Button>
            </div>
          ))}
          <Button variant="secondary" onClick={() => setData((x) => ({ ...x, depresiasi: [...x.depresiasi, { umurMin: 0, umurMax: null, faktorBp: 10000, sumber: "", status: "perlu_divalidasi" }] }))}>Tambah rentang</Button>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-xl font-semibold">Pita persentase kerusakan</h2>
          <p className="text-sm text-muted">
            Pita harus berurutan dari 0% sampai 100% tanpa celah atau tumpang tindih. Nilai tengah dipakai sebagai persentase
            bawaan; petugas boleh mengisi persentase sendiri di dalam pita. “Tidak ada kerusakan” selalu tepat 0%.
          </p>
          {data.kerusakan.map((k, i) => (
            <div key={k.tingkat} className="space-y-3 rounded-lg border border-border p-3">
              <h3 className="font-semibold">{TINGKAT_LABEL[k.tingkat]}{k.tingkat === "tidak_ada" ? " (tetap 0%)" : ""}</h3>
              <div className={k.tingkat === "tidak_ada" ? "pointer-events-none grid gap-3 opacity-60 sm:grid-cols-3" : "grid gap-3 sm:grid-cols-3"} aria-disabled={k.tingkat === "tidak_ada"}>
                <Field label="Minimum" htmlFor={`k${i}-min`}><NumberInput id={`k${i}-min`} value={bpToPercent(k.min)} onChange={(v) => setRow("kerusakan", i, { min: percentToBp(v ?? 0) })} suffix="%" /></Field>
                <Field label="Tengah" htmlFor={`k${i}-t`}><NumberInput id={`k${i}-t`} value={bpToPercent(k.tengah)} onChange={(v) => setRow("kerusakan", i, { tengah: percentToBp(v ?? 0) })} suffix="%" /></Field>
                <Field label="Maksimum" htmlFor={`k${i}-max`}><NumberInput id={`k${i}-max`} value={bpToPercent(k.max)} onChange={(v) => setRow("kerusakan", i, { max: percentToBp(v ?? 0) })} suffix="%" /></Field>
              </div>
              <Field label="Deskripsi untuk petugas" htmlFor={`k${i}-desk`}><input id={`k${i}-desk`} className={inputClass} value={k.deskripsi} onChange={(e) => setRow("kerusakan", i, { deskripsi: e.target.value })} /></Field>
              <SourceFields id={`k${i}`} sumber={k.sumber} status={k.status} onSumber={(v) => setRow("kerusakan", i, { sumber: v })} onStatus={(v) => setRow("kerusakan", i, { status: v })} />
            </div>
          ))}
        </Card>

        <Card className="space-y-4">
          <h2 className="text-xl font-semibold">Aturan kapan taksiran wajib</h2>
          <p className="text-sm text-muted">
            “Wajib”: minimal satu komponen harus ditaksir. “Opsional”: boleh tidak ditaksir dengan alasan. “Tidak ditaksir”: aturan
            menetapkan tidak perlu ditaksir, dengan alasan tertulis.
          </p>
          {JENIS_OBJEK_LIST.map((j) => {
            const i = data.aturan.findIndex((a) => a.jenisObjek === j);
            const a = data.aturan[i] ?? { jenisObjek: j, kewajiban: "opsional" as Kewajiban, alasan: "", sumber: "", status: "perlu_divalidasi" as StatusReferensi };
            const upd = (patch: Partial<typeof a>) =>
              setData((d) => ({
                ...d,
                aturan: i >= 0 ? d.aturan.map((r, x) => (x === i ? { ...r, ...patch } : r)) : [...d.aturan, { ...a, ...patch }],
              }));
            return (
              <div key={j} className="space-y-3 rounded-lg border border-border p-3">
                <h3 className="font-semibold">{jenisLabel(j)}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Ketentuan" htmlFor={`a-${j}-k`}>
                    <select id={`a-${j}-k`} className={selectClass} value={a.kewajiban} onChange={(e) => upd({ kewajiban: e.target.value as Kewajiban })}>
                      <option value="wajib">Wajib ditaksir</option>
                      <option value="opsional">Opsional</option>
                      <option value="tidak_ditaksir">Tidak ditaksir</option>
                    </select>
                  </Field>
                  <Field label="Alasan (wajib bila tidak ditaksir)" htmlFor={`a-${j}-r`}>
                    <input id={`a-${j}-r`} className={inputClass} value={a.alasan} onChange={(e) => upd({ alasan: e.target.value })} />
                  </Field>
                </div>
                <SourceFields id={`a-${j}`} sumber={a.sumber} status={a.status} onSumber={(v) => upd({ sumber: v })} onStatus={(v) => upd({ status: v })} />
              </div>
            );
          })}
        </Card>
      </fieldset>

      {messages.length > 0 ? (
        <div role="alert" className="rounded-lg bg-notice-bg p-3 text-notice-fg">
          <p className="font-medium">Perlu diperbaiki sebelum diaktifkan:</p>
          <ul className="mt-1 list-disc pl-5">{messages.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      ) : null}
      {info ? <p role="status" className="rounded-lg bg-background p-3">{info}</p> : null}

      {!locked ? (
        <div className="sticky bottom-0 -mx-4 flex flex-wrap gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <Button variant="secondary" disabled={busy} onClick={() => act(async () => { await save(); setInfo("Draf versi tersimpan."); })}>Simpan draf</Button>
          <Button
            disabled={busy}
            onClick={() => act(async () => {
              const errs = validateReference(full());
              if (errs.length > 0) { setMessages(errs); return; }
              await save();
              const result = await activateVersion(initial.id, actor);
              if (result.length > 0) { setMessages(result); return; }
              router.push("/admin/referensi");
            })}
          >
            Simpan dan aktifkan
          </Button>
          <Button
            variant="ghost" disabled={busy}
            onClick={() => act(async () => {
              if (!window.confirm("Hapus draf versi ini? Tindakan ini tidak dapat dibatalkan.")) return;
              await deleteVersion(initial.id, actor);
              router.push("/admin/referensi");
            })}
          >
            Hapus draf
          </Button>
        </div>
      ) : (
        <Link href="/admin/referensi" className={buttonClass("secondary")}>Kembali ke daftar versi</Link>
      )}
    </div>
  );
}
