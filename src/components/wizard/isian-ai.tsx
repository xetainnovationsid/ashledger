"use client";

import { useState } from "react";
import { Alert, Button, Card, CardHeader, Field, textareaClass } from "@/components/ui";
import { requestIsian } from "@/lib/ai/isian-client";
import { applyEntries, buildEntries, type IsianEntry } from "@/lib/ai/isian";
import { todayJakarta } from "@/lib/ai/isian-handler";
import { useSession } from "@/lib/auth/session";
import { supabaseConfigured } from "@/lib/supabase/client";
import type { StepProps } from "./types";

const MAX = 1500;

/**
 * Suggests form fields from a short free-text note. Nothing is filled until the officer applies it, field by
 * field, and a field the officer already filled is never ticked by default. Shown only to signed-in officers
 * on a configured server; the rest of the form works the same without it.
 */
export function IsianAi({ k, update }: Pick<StepProps, "k" | "update">) {
  const { session } = useSession();
  const [teks, setTeks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<IsianEntry[] | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [masked, setMasked] = useState(0);

  const eligible = supabaseConfigured && session && !session.demo && (session.role === "petugas" || session.role === "admin");
  if (!eligible) return null;

  async function suggest() {
    const today = todayJakarta(new Date());
    setBusy(true);
    setError(null);
    setEntries(null);
    try {
      const r = await requestIsian(teks.trim());
      const list = buildEntries(k, r.saran, today);
      setEntries(list);
      setChosen(new Set(list.filter((e) => !e.occupied).map((e) => e.field)));
      setMasked(r.disamarkan);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Usulan belum dapat dibuat. Isi kolom secara manual.");
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    if (!entries) return;
    update(applyEntries(entries.filter((e) => chosen.has(e.field))));
    setEntries(null);
    setTeks("");
  }

  const toggle = (field: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });

  return (
    <Card className="space-y-4">
      <CardHeader
        eyebrow="Langkah 1 · Bantuan isian"
        title="Isi dari catatan"
        description="Tulis cerita singkat kejadian, lalu minta usulan isian. Usulan hanya menyalin yang Anda tulis, tidak terisi sendiri, dan Anda memilih mana yang dipakai."
      />
      <Field
        label="Catatan kejadian" htmlFor="catatan-isian" need="opsional"
        hint="Jangan menulis nama atau nomor telepon korban. Nomor telepon dan e-mail disamarkan otomatis, tetapi nama tidak dapat dikenali."
        error={teks.length > MAX ? `Catatan paling banyak ${MAX} karakter.` : undefined}
      >
        <textarea
          id="catatan-isian" rows={4} className={textareaClass} value={teks} onChange={(e) => setTeks(e.target.value)}
          placeholder="Contoh: Kebakaran dapur rumah di Jl. Gubeng 12, kemarin sekitar jam 22.40. Dugaan korsleting kompor listrik. Dua orang luka ringan."
        />
      </Field>
      <Button variant="secondary" disabled={busy || teks.trim().length < 10 || teks.length > MAX} onClick={suggest}>
        {busy ? "Membaca catatan…" : "Usulkan isian"}
      </Button>
      {error ? <p role="alert" className="text-sm text-notice-fg">{error}</p> : null}

      {entries ? (
        entries.length === 0 ? (
          <Alert tone="info" title="Tidak ada usulan baru">
            Catatan tidak menyebut isian yang berbeda dari yang sudah ada di formulir, atau tidak cukup jelas. Isi kolom secara manual.
          </Alert>
        ) : (
          <div className="space-y-3" role="group" aria-label="Usulan isian">
            <p className="text-sm text-muted">
              Periksa tiap usulan. Kolom yang sudah Anda isi tidak dicentang dan tidak akan diganti kecuali Anda mencentangnya.
              {masked > 0 ? ` ${masked} data pribadi pada catatan disamarkan sebelum dibaca.` : ""}
            </p>
            <ul className="space-y-2">
              {entries.map((e) => (
                <li key={e.field}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/80 bg-background/60 p-3.5">
                    <input type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" checked={chosen.has(e.field)} onChange={() => toggle(e.field)} />
                    <span className="text-sm">
                      <span className="block font-medium">{e.label}</span>
                      <span className="block">Usulan: <strong>{e.suggested}</strong></span>
                      <span className="block text-muted">
                        Sekarang: {e.current}{e.occupied ? " (sudah Anda isi)" : ""}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Button disabled={chosen.size === 0} onClick={apply}>Pakai yang dicentang</Button>
              <Button variant="ghost" onClick={() => setEntries(null)}>Abaikan</Button>
            </div>
          </div>
        )
      ) : null}
    </Card>
  );
}
