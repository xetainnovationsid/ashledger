"use client";

import { useState } from "react";
import { Badge, Button, Card, Field, inputClass } from "@/components/ui";
import { NumberInput } from "@/components/wizard/number-input";
import { KATEGORI_LABEL } from "@/lib/calc/assess";
import { describeMasalah } from "@/lib/calc/closure";
import type { ReferenceData } from "@/lib/calc/reference";
import { WorkflowError, type KejadianLocal } from "@/lib/db/local";
import {
  closureOf, kembalikan, tambahKomentar, tandaiPendataanSelesai, tetapkanNilaiFinal, tutup, validasi, type ActorR,
} from "@/lib/db/workflow";
import { BASIS_LABEL } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";

function useRun() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof WorkflowError ? e.message : "Tindakan belum berhasil. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, run };
}

function FinalValueRow({ k, komponenId, actor, disabled }: { k: KejadianLocal; komponenId: string; actor: ActorR; disabled: boolean }) {
  const c = k.komponen.find((x) => x.id === komponenId)!;
  const snap = k.snapshot!.komponen.find((x) => x.id === komponenId)!;
  const [value, setValue] = useState<number | null>(c.nilaiFinal ?? snap.nilaiAwal);
  const [alasan, setAlasan] = useState(c.alasanRevisi);
  const { error, busy, run } = useRun();
  const differs = value !== null && value !== snap.nilaiAwal;

  return (
    <div className="space-y-3 border-t border-border pt-4 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-semibold">{KATEGORI_LABEL[c.kategori]}</h3>
        {snap.basis ? <Badge tone="info">{BASIS_LABEL[snap.basis]}</Badge> : null}
        <Badge tone={snap.statusVerifikasi === "terverifikasi" ? "info" : "notice"}>
          {snap.statusVerifikasi === "terverifikasi" ? "Terverifikasi" : "Keterangan pemilik"}
        </Badge>
        {snap.basis === "taksiran_cepat" ? <Badge tone="notice">Taksir cepat · perlu ditinjau</Badge> : null}
      </div>
      <p className="text-sm text-muted">
        Rentang penilai: {formatRupiah(snap.nilaiMin ?? 0)} – {formatRupiah(snap.nilaiMax ?? 0)} · nilai awal {formatRupiah(snap.nilaiAwal ?? 0)}
      </p>
      <details className="text-sm">
        <summary className="min-h-10 cursor-pointer py-2 text-primary">Rincian rumus</summary>
        <ul className="space-y-1 text-muted">{snap.rincian.map((l, i) => <li key={i}>{l.label}: {l.rumus}</li>)}</ul>
      </details>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nilai final" htmlFor={`final-${c.id}`}>
          <NumberInput id={`final-${c.id}`} integer value={value} onChange={setValue} suffix="Rp" />
        </Field>
        <Field label={differs ? "Alasan revisi (wajib)" : "Alasan revisi"} htmlFor={`rev-${c.id}`}>
          <input id={`rev-${c.id}`} className={inputClass} value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: hasil verifikasi lapangan" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary" disabled={disabled || busy || value === null}
          onClick={() => run(() => tetapkanNilaiFinal(k.id, c.id, value as number, alasan, actor))}
        >
          Tetapkan nilai final
        </Button>
        {c.nilaiFinal !== null ? (
          <p className="text-sm text-muted">
            Final saat ini {formatRupiah(c.nilaiFinal)} · {c.validatorNama}, {c.tanggalValidasi ? new Date(c.tanggalValidasi).toLocaleDateString("id-ID") : ""}
          </p>
        ) : <p className="text-sm text-muted">Belum ditetapkan.</p>}
      </div>
      {error ? <p role="alert" className="text-sm text-notice-fg">{error}</p> : null}
    </div>
  );
}

/** Reviewer tools: set final values, validate, return with a comment, close. Shown to validators and admins. */
export function ReviewPanel({ k, reference, actor }: { k: KejadianLocal; reference: ReferenceData; actor: ActorR }) {
  const [komentar, setKomentar] = useState("");
  const { error, busy, run } = useRun();

  const ownRecord = k.penilaiId !== null && k.penilaiId === actor.userId;
  const reviewable = k.status === "diajukan" || k.status === "divalidasi";
  const cekValidasi = closureOf(k, reference, false);
  const cekTutup = closureOf(k, reference, true);
  const ditaksir = k.komponen.filter((c) => c.keputusan === "ditaksir");

  if (!k.snapshot || !reviewable) {
    return (
      <Card>
        <p className="text-muted">
          {k.status === "ditutup" ? "Record ini sudah ditutup." : "Record ini belum diajukan atau sedang dikembalikan kepada petugas."}
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {ownRecord ? (
        <p className="rounded-lg bg-notice-bg p-3 text-notice-fg">
          Anda adalah penilai record ini. Validasi harus dilakukan oleh orang lain.
        </p>
      ) : null}

      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Tinjau nilai</h2>
        <p className="text-sm text-muted">
          Nilai final ditetapkan per komponen. Validator dan tanggal validasi dicatat otomatis dari akun Anda.
        </p>
        {ditaksir.length === 0 ? <p className="text-muted">Tidak ada komponen yang ditaksir.</p> : null}
        {ditaksir.map((c) => (
          <FinalValueRow key={`${c.id}-${c.nilaiFinal}`} k={k} komponenId={c.id} actor={actor} disabled={ownRecord} />
        ))}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Keputusan</h2>

        {k.status === "diajukan" ? (
          <div className="space-y-2">
            <Button disabled={busy || ownRecord || !cekValidasi.siap} onClick={() => run(() => validasi(k.id, actor))}>Validasi record</Button>
            {!cekValidasi.siap ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{cekValidasi.masalah.map((m) => <li key={m}>{describeMasalah(m)}</li>)}</ul>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2">
            <Button disabled={busy || !cekTutup.siap} onClick={() => run(() => tutup(k.id, actor))}>Tutup record</Button>
            {!cekTutup.siap ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{cekTutup.masalah.map((m) => <li key={m}>{describeMasalah(m)}</li>)}</ul>
            ) : <p className="text-sm text-muted">Semua syarat penutupan terpenuhi. Record yang ditutup tidak dapat diubah lagi.</p>}
          </div>
        )}

        {k.pendataanBerlanjut ? (
          <div className="space-y-2">
            <p className="text-sm text-muted">Kerugian masih dalam pendataan (tindak lanjut {k.tindakLanjutTanggal}).</p>
            <Button variant="secondary" disabled={busy} onClick={() => run(() => tandaiPendataanSelesai(k.id, actor))}>Tandai pendataan selesai</Button>
          </div>
        ) : null}

        <div className="space-y-2 border-t border-border pt-4">
          <Field label="Komentar untuk petugas" htmlFor="komentar" hint="Wajib diisi bila record dikembalikan. Jelaskan apa yang perlu dilengkapi atau diperiksa ulang.">
            <textarea id="komentar" rows={3} className={inputClass + " py-2"} value={komentar} onChange={(e) => setKomentar(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={busy} onClick={() => run(async () => { await kembalikan(k.id, komentar, actor); setKomentar(""); })}>
              Kembalikan ke petugas
            </Button>
            <Button variant="ghost" disabled={busy || komentar.trim() === ""} onClick={() => run(async () => { await tambahKomentar(k.id, komentar, actor); setKomentar(""); })}>
              Simpan sebagai catatan
            </Button>
          </div>
        </div>
        {error ? <p role="alert" className="rounded-lg bg-notice-bg p-3 text-notice-fg">{error}</p> : null}
      </Card>

    </div>
  );
}
