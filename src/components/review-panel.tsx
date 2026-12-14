"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Alert, Badge, Button, Card, CardHeader, Field, inputClass, textareaClass } from "@/components/ui";
import { NumberInput } from "@/components/wizard/number-input";
import { KATEGORI_LABEL } from "@/lib/calc/assess";
import { describeMasalah } from "@/lib/calc/closure";
import type { ReferenceData } from "@/lib/calc/reference";
import { WorkflowError, type KejadianLocal } from "@/lib/db/local";
import {
  closureOf,
  kembalikan,
  tambahKomentar,
  tandaiPendataanSelesai,
  tetapkanNilaiFinal,
  tutup,
  validasi,
  type ActorR,
} from "@/lib/db/workflow";
import { BASIS_LABEL } from "@/lib/labels";
import { formatRupiah, MAX_RUPIAH_ENTRY } from "@/lib/money";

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

function FinalValueRow({
  k,
  komponenId,
  actor,
  disabled,
}: {
  k: KejadianLocal;
  komponenId: string;
  actor: ActorR;
  disabled: boolean;
}) {
  const c = k.komponen.find((x) => x.id === komponenId)!;
  const snap = k.snapshot!.komponen.find((x) => x.id === komponenId)!;
  const [value, setValue] = useState<number | null>(c.nilaiFinal ?? snap.nilaiAwal);
  const [alasan, setAlasan] = useState(c.alasanRevisi);
  const { error, busy, run } = useRun();
  const differs = value !== null && value !== snap.nilaiAwal;

  return (
    <div className="space-y-4 rounded-xl border border-border/80 bg-background/65 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-foreground sm:text-lg">{KATEGORI_LABEL[c.kategori]}</h3>
          {snap.basis ? <Badge tone="info">{BASIS_LABEL[snap.basis]}</Badge> : null}
          <Badge tone={snap.statusVerifikasi === "terverifikasi" ? "success" : "notice"}>
            {snap.statusVerifikasi === "terverifikasi" ? "Terverifikasi" : "Keterangan pemilik"}
          </Badge>
          {snap.basis === "taksiran_cepat" ? <Badge tone="notice">Taksir cepat · perlu ditinjau</Badge> : null}
        </div>
        {c.nilaiFinal !== null ? <Badge tone="success">Nilai final ditetapkan</Badge> : <Badge tone="neutral">Belum ditetapkan</Badge>}
      </div>

      <div className="grid gap-2 rounded-xl border border-border/60 bg-surface/75 px-3.5 py-2.5 text-sm sm:grid-cols-2">
        <div>
          <span className="block text-xs font-semibold text-muted">Rentang penilai</span>
          <span className="font-mono font-medium tabular-nums text-foreground">
            {formatRupiah(snap.nilaiMin ?? 0)} – {formatRupiah(snap.nilaiMax ?? 0)}
          </span>
        </div>
        <div>
          <span className="block text-xs font-semibold text-muted">Nilai awal (tengah)</span>
          <span className="font-mono font-semibold tabular-nums text-primary">{formatRupiah(snap.nilaiAwal ?? 0)}</span>
        </div>
      </div>

      <details className="group text-sm">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 font-medium text-primary hover:underline [&::-webkit-details-marker]:hidden">
          <span>Lihat rincian rumus</span>
          <ChevronDown className="size-4 transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul className="mt-2 space-y-1 rounded-xl border border-border/60 bg-background/80 p-3 font-mono text-xs text-muted">
          {snap.rincian.map((l, i) => (
            <li key={i}>
              <strong className="text-foreground">{l.label}:</strong> {l.rumus}
            </li>
          ))}
        </ul>
      </details>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nilai final" htmlFor={`final-${c.id}`}>
          <NumberInput id={`final-${c.id}`} integer max={MAX_RUPIAH_ENTRY} maxLabel="Rp 100 miliar" value={value} onChange={setValue} suffix="Rp" />
        </Field>
        <Field
          label="Alasan revisi"
          required={differs}
          description={differs ? "Wajib diisi karena berbeda dari nilai awal." : "Opsional bila sama dengan nilai awal."}
          htmlFor={`rev-${c.id}`}
        >
          <input
            id={`rev-${c.id}`}
            className={inputClass}
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder="Contoh: hasil verifikasi lapangan"
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || busy || value === null}
          onClick={() => run(() => tetapkanNilaiFinal(k.id, c.id, value as number, alasan, actor))}
        >
          Tetapkan nilai final
        </Button>
        {c.nilaiFinal !== null ? (
          <p className="text-xs text-muted sm:text-sm">
            Final saat ini <strong className="font-mono text-foreground tabular-nums">{formatRupiah(c.nilaiFinal)}</strong> ·{" "}
            {c.validatorNama}
            {c.tanggalValidasi ? `, ${new Date(c.tanggalValidasi).toLocaleDateString("id-ID")}` : ""}
          </p>
        ) : (
          <p className="text-xs text-muted sm:text-sm">Belum ditetapkan.</p>
        )}
      </div>

      {error ? <Alert tone="notice">{error}</Alert> : null}
    </div>
  );
}

/** Reviewer tools: set final values, validate, return with a comment, close. Shown to validators and admins. */
export function ReviewPanel({ k, reference, actor }: { k: KejadianLocal; reference: ReferenceData; actor: ActorR }) {
  const [komentar, setKomentar] = useState("");
  const { error, busy, run } = useRun();

  const ownRecord = actor.role !== "system_admin" && k.penilaiId !== null && k.penilaiId === actor.userId;
  const reviewable = k.status === "diajukan" || k.status === "divalidasi";
  const cekValidasi = closureOf(k, reference, false);
  const cekTutup = closureOf(k, reference, true);
  const ditaksir = k.komponen.filter((c) => c.keputusan === "ditaksir");

  if (!k.snapshot || !reviewable) {
    return (
      <Alert tone="neutral">
        {k.status === "ditutup"
          ? "Record ini sudah ditutup."
          : "Record ini belum diajukan atau sedang dikembalikan kepada petugas."}
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {ownRecord ? (
        <Alert tone="notice" title="Pemisahan peran penilai & validator">
          Anda adalah penilai record ini. Validasi harus dilakukan oleh orang lain.
        </Alert>
      ) : null}

      <Card className="space-y-5">
        <CardHeader
          eyebrow="Validasi · 01"
          title="Tinjau nilai per komponen"
          description="Nilai final ditetapkan per komponen. Nama validator dan tanggal validasi dicatat otomatis dari akun Anda."
        />
        {ditaksir.length === 0 ? <p className="text-sm text-muted">Tidak ada komponen yang ditaksir.</p> : null}
        <div className="space-y-4">
          {ditaksir.map((c) => (
            <FinalValueRow key={`${c.id}-${c.nilaiFinal}`} k={k} komponenId={c.id} actor={actor} disabled={ownRecord} />
          ))}
        </div>
      </Card>

      <Card className="space-y-5">
        <CardHeader
          eyebrow="Validasi · 02"
          title="Keputusan dan catatan"
          action={
            k.status === "diajukan" ? (
              <Badge tone={cekValidasi.siap ? "success" : "notice"}>
                {cekValidasi.siap ? "Siap divalidasi" : "Syarat belum lengkap"}
              </Badge>
            ) : (
              <Badge tone={cekTutup.siap ? "success" : "notice"}>
                {cekTutup.siap ? "Siap ditutup" : "Belum siap ditutup"}
              </Badge>
            )
          }
        />

        {k.status === "diajukan" ? (
          <div className="space-y-3 rounded-xl border border-border/80 bg-background/60 p-4">
            <Button
              disabled={busy || ownRecord || !cekValidasi.siap}
              onClick={() => run(() => validasi(k.id, actor))}
            >
              Validasi record
            </Button>
            {!cekValidasi.siap ? (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-notice-fg">
                  Syarat validasi belum terpenuhi
                </p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                  {Array.from(new Set(cekValidasi.masalah.map(describeMasalah))).map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-border/80 bg-background/60 p-4">
            <Button disabled={busy || !cekTutup.siap} onClick={() => run(() => tutup(k.id, actor))}>
              Tutup record
            </Button>
            {!cekTutup.siap ? (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-notice-fg">
                  Syarat penutupan belum terpenuhi
                </p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                  {Array.from(new Set(cekTutup.masalah.map(describeMasalah))).map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-muted">
                Semua syarat penutupan terpenuhi. Record yang ditutup tidak dapat diubah lagi.
              </p>
            )}
          </div>
        )}

        {k.pendataanBerlanjut ? (
          <Alert
            tone="notice"
            title="Pendataan berlanjut"
            action={
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => run(() => tandaiPendataanSelesai(k.id, actor))}
              >
                Tandai pendataan selesai
              </Button>
            }
          >
            Kerugian masih dalam pendataan (tindak lanjut {k.tindakLanjutTanggal}).
          </Alert>
        ) : null}

        <div className="space-y-3 border-t border-border/80 pt-5">
          <Field
            label="Catatan & komentar untuk petugas"
            description="Wajib diisi bila record dikembalikan. Jelaskan apa yang perlu dilengkapi atau diperiksa ulang."
            htmlFor="komentar"
          >
            <textarea
              id="komentar"
              rows={3}
              className={textareaClass}
              value={komentar}
              onChange={(e) => setKomentar(e.target.value)}
              placeholder="Tulis catatan hasil pemeriksaan atau alasan pengembalian…"
            />
          </Field>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await kembalikan(k.id, komentar, actor);
                  setKomentar("");
                })
              }
            >
              Kembalikan ke petugas
            </Button>
            <Button
              variant="ghost"
              disabled={busy || komentar.trim() === ""}
              onClick={() =>
                run(async () => {
                  await tambahKomentar(k.id, komentar, actor);
                  setKomentar("");
                })
              }
            >
              Simpan sebagai catatan
            </Button>
          </div>
        </div>

        {error ? <Alert tone="notice">{error}</Alert> : null}
      </Card>
    </div>
  );
}
