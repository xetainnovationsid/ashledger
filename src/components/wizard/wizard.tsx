"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/auth/session";
import { LEDGER_EASE } from "@/components/motion";
import { Alert, Badge, Button, buttonClass, NeedTag } from "@/components/ui";
import { assessIncident, emptyComponent } from "@/lib/calc/assess";
import { useActiveReference, useActor } from "@/lib/db/hooks";
import { dapatDiubah, db, newId, saveKejadian, WorkflowError, type KejadianLocal } from "@/lib/db/local";
import { lihatUrl } from "@/lib/routes";
import { syncNow } from "@/lib/sync/client";
import { ajukan } from "@/lib/db/workflow";
import { validateKejadianStep, type StepErrors } from "@/lib/schemas/kejadian";
import { StepAset, suggestedCategories } from "./step-aset";
import { StepHasil } from "./step-hasil";
import { StepKejadian } from "./step-kejadian";
import { StepKerusakan } from "./step-kerusakan";

const STEPS = ["Kejadian", "Aset terdampak", "Tingkat kerusakan", "Hasil dan basis"];

/** Loads the local record once, then hands it to the editor (which owns the in-memory draft). */
export function Wizard({ id }: { id: string }) {
  const record = useLiveQuery(() => db().kejadian.get(id), [id], null);
  if (record === null) return <p className="text-muted">Memuat…</p>;
  if (record === undefined) {
    return (
      <div className="space-y-4">
        <p>Kejadian tidak ditemukan di perangkat ini.</p>
        <Link href="/kejadian" className={buttonClass("secondary")}>Kembali ke daftar</Link>
      </div>
    );
  }
  return <WizardEditor key={`${id}:${record.status}`} initial={record} />;
}

function WizardEditor({ initial }: { initial: KejadianLocal }) {
  const router = useRouter();
  const [k, setK] = useState<KejadianLocal>(initial);
  const [step, setStep] = useState(Math.min(initial.step ?? 0, STEPS.length - 1));
  const [errors, setErrors] = useState<StepErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const dirty = useRef(false);
  const reference = useActiveReference();
  const { actor } = useActor();
  const { session } = useSession();

  const syncSavedStep = () => {
    if (session) void syncNow(session);
  };

  // Autosave shortly after every change so nothing is lost when the signal or battery fails.
  useEffect(() => {
    if (!dirty.current || !actor) return;
    const t = setTimeout(() => { saveKejadian(k, actor, { refId: reference.versi.id }).then(() => { dirty.current = false; }).catch(() => {}); }, 400);
    return () => clearTimeout(t);
  }, [k, actor, reference.versi.id]);

  const update = useCallback((patch: Partial<KejadianLocal>) => {
    dirty.current = true;
    setK((prev) => {
      const next = { ...prev, ...patch };
      // Quick-estimate mode fixes the basis, so it can never be mistaken for a verified value.
      if (next.taksirCepat) {
        next.komponen = next.komponen.map((c) => (c.keputusan === "ditaksir" ? { ...c, basis: "taksiran_cepat" as const } : c));
      }
      return next;
    });
  }, []);

  if (!actor) return <p className="text-muted">Memuat…</p>;
  if (!dapatDiubah(k.status)) {
    return (
      <div className="space-y-4">
        <p>Kejadian ini sudah diajukan dan tidak dapat diubah lagi oleh petugas.</p>
        <Link href={lihatUrl(k.id)} className={buttonClass("secondary")}>Lihat hasil</Link>
      </div>
    );
  }

  const goTo = async (n: number) => {
    await saveKejadian({ ...k, step: n }, actor, { refId: reference.versi.id });
    dirty.current = false;
    syncSavedStep();
    setStep(n);
    setErrors({});
    window.scrollTo({ top: 0 });
  };

  const next = async () => {
    if (step === 0) {
      const e = validateKejadianStep(k);
      setErrors(e);
      if (Object.keys(e).length > 0) return;
      // Start step 2 with the main component for this object type so the officer is not facing an empty page.
      if (k.komponen.length === 0) {
        const kategori = suggestedCategories(k.jenisObjek)[0];
        const first = { ...emptyComponent(newId(), kategori), luasM2: kategori === "bangunan" ? k.luasTerdampakM2 : null };
        const withFirst = { ...k, komponen: [first], step: 1 };
        setK(withFirst);
        await saveKejadian(withFirst, actor, { refId: reference.versi.id });
        dirty.current = false;
        syncSavedStep();
        setStep(1);
        window.scrollTo({ top: 0 });
        return;
      }
    }
    await goTo(step + 1);
  };

  const assessment = assessIncident(k.jenisObjek, k.komponen, reference);
  const extra: string[] = [];
  if (k.penilai.trim() === "") extra.push("Isi nama petugas penilai di langkah pertama.");
  if (k.pendataanBerlanjut && !k.tindakLanjutTanggal) extra.push("Tentukan tanggal tindak lanjut untuk pendataan yang masih berlanjut.");
  const siap = assessment.belumSiap.length === 0 && extra.length === 0;

  const submit = async () => {
    if (!siap) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await saveKejadian({ ...k, step }, actor, { refId: reference.versi.id });
      dirty.current = false;
      await ajukan(k.id, reference, actor);
      setSubmitting(false);
      router.push(lihatUrl(k.id));
    } catch (e) {
      setSubmitError(e instanceof WorkflowError ? e.message : "Pengajuan belum berhasil. Data Anda tetap tersimpan di perangkat.");
      setSubmitting(false);
    }
  };

  const props = { k, update, reference, errors };

  return (
    <div className="space-y-6">
      <nav aria-label="Langkah" className="space-y-2.5">
        <ol className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-elevated p-1 sm:grid-cols-4">
          {STEPS.map((s, i) => {
            const active = i === step;
            const done = i < step;
            return (
              <li key={s} className="min-w-0">
                <button
                  type="button" onClick={() => (i <= step ? goTo(i) : undefined)} disabled={i > step}
                  aria-current={active ? "step" : undefined}
                  className={`relative min-h-14 w-full cursor-pointer overflow-hidden rounded-xl px-3.5 py-2.5 text-left text-sm leading-tight transition-colors ${
                    active
                      ? "text-primary-foreground"
                      : done
                        ? "text-foreground hover:bg-foreground/[0.06]"
                        : "text-muted"
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {active ? (
                    <motion.span
                      layoutId="wizard-step-bg"
                      transition={{ type: "spring", stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-primary shadow-[var(--shadow-card)]"
                    />
                  ) : null}
                  <span className={`relative z-10 block text-xs font-medium ${active ? "opacity-85" : done ? "text-primary" : "opacity-75"}`}>
                    0{i + 1}{done ? " · Selesai" : ""}
                  </span>
                  <span className="relative z-10 mt-0.5 block truncate font-medium">{s}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Badge tone="neutral">Tersimpan otomatis di perangkat</Badge>
          {k.taksirCepat ? <Badge tone="notice">Taksir cepat</Badge> : null}
        </p>
        {k.status === "dikembalikan" && k.catatanPengembalian ? (
          <Alert tone="notice" title="Catatan validator">
            {k.catatanPengembalian}
          </Alert>
        ) : null}
      </nav>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: LEDGER_EASE }}
          className="space-y-6"
        >
          <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">{STEPS[step]}</h1>
          <ul className="space-y-1.5 rounded-xl border border-border/70 bg-surface px-4 py-3 text-sm text-muted" aria-label="Arti label isian">
            <li className="flex flex-wrap items-center gap-2"><NeedTag need="wajib" /> harus diisi agar catatan dapat diajukan. Isian kosong ditandai merah.</li>
            <li className="flex flex-wrap items-center gap-2"><NeedTag need="wajib_tutup" /> boleh kosong saat diajukan bila alasannya dicatat; harus lengkap sebelum record ditutup.</li>
            <li className="flex flex-wrap items-center gap-2"><NeedTag need="opsional" /> boleh dilewati.</li>
          </ul>

          {step === 0 && <StepKejadian {...props} />}
          {step === 1 && <StepAset {...props} />}
          {step === 2 && <StepKerusakan {...props} />}
          {step === 3 && <StepHasil {...props} />}
        </motion.div>
      </AnimatePresence>

      {submitError ? <Alert tone="notice">{submitError}</Alert> : null}
      {step === 3 && extra.length > 0 ? (
        <Alert tone="neutral" title="Kelengkapan sebelum pengajuan">
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {extra.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <div className="material-chrome sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-full border border-border/60 px-3 py-2 shadow-[var(--shadow-float)]">
        <Button
          variant="secondary"
          onClick={() => (step === 0 ? router.push("/kejadian") : goTo(step - 1))}
        >
          {step === 0 ? "Kembali ke daftar" : "Kembali"}
        </Button>
        {step < STEPS.length - 1 ? (
          <Button onClick={next}>Lanjut</Button>
        ) : (
          <Button onClick={submit} disabled={!siap || submitting}>
            {k.taksirCepat ? "Ajukan untuk ditinjau validator" : "Ajukan ke validator"}
          </Button>
        )}
      </div>
    </div>
  );
}
