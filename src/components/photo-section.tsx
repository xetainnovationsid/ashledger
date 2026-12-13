"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { AiSaranForFoto, useAiState } from "@/components/ai-saran";
import { Alert, Button, Card, CardHeader, Field, inputClass, selectClass } from "@/components/ui";
import { KATEGORI_LABEL, type ComponentDraft } from "@/lib/calc/assess";
import { useActor } from "@/lib/db/hooks";
import { addFoto, db, removeFoto, type FotoLocal } from "@/lib/db/local";
import { useSession } from "@/lib/auth/session";
import { compressImage } from "@/lib/image";
import { measurePhoto } from "@/lib/photo-quality-browser";
import { qualityHints } from "@/lib/photo-quality";
import { supabaseConfigured } from "@/lib/supabase/client";
import type { AiState } from "@/lib/ai/client";

function Thumb({ f, editable, ai }: { f: FotoLocal; editable: boolean; ai: { state: AiState; reload: () => Promise<unknown> } | null }) {
  const { actor } = useActor();
  const [url, setUrl] = useState<string | null>(null);
  // A data URL avoids object-URL lifecycle problems; photos are already compressed to a few hundred KB.
  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setUrl(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(f.blob);
    return () => { reader.onload = null; };
  }, [f.blob]);
  return (
    <figure className="space-y-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={f.keterangan || "Foto bukti"} className="aspect-square w-full rounded-xl border border-border object-cover" /> : null}
      <figcaption className="text-sm text-muted">{f.keterangan || "Tanpa keterangan"}</figcaption>
      {ai ? <AiSaranForFoto fotoId={f.id} state={ai.state} editable={editable} reload={ai.reload} /> : null}
      {editable ? <Button variant="ghost" className="min-h-10 px-2" onClick={() => actor && removeFoto(f.id, actor)}>Hapus foto</Button> : null}
    </figure>
  );
}

/** Evidence photos are compressed on the device and stored locally until they can be uploaded. */
export function PhotoSection({
  kejadianId, components, editable,
}: { kejadianId: string; components: ComponentDraft[]; editable: boolean }) {
  const { actor } = useActor();
  const fotos = useLiveQuery(() => db().foto.where("kejadianId").equals(kejadianId).toArray(), [kejadianId]);
  // AI descriptions exist only on the server, so they appear for signed-in (non-demo) users once a photo has synced.
  const { session } = useSession();
  const aiEnabled = supabaseConfigured && Boolean(session) && session?.demo !== true;
  const { state: aiState, reload: aiReload } = useAiState((fotos ?? []).map((f) => f.id), aiEnabled);
  const ai = aiEnabled ? { state: aiState, reload: aiReload } : null;
  const [keterangan, setKeterangan] = useState("");
  const [komponenId, setKomponenId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length || !actor) return;
    setBusy(true);
    setError(null);
    setHints([]);
    try {
      const found: string[] = [];
      const list = Array.from(files);
      for (const [i, file] of list.entries()) {
        const blob = await compressImage(file);
        await addFoto({ kejadianId, komponenId: komponenId || null, keterangan: keterangan.trim(), blob }, actor);
        // The photo is already saved; the check only adds a hint, and any failure of it is ignored.
        const label = list.length > 1 ? `Foto ${i + 1}` : "Foto ini";
        for (const h of qualityHints(await measurePhoto(blob))) found.push(`${label} ${h}.`);
      }
      setHints(found);
      setKeterangan("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Foto belum dapat disimpan.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Card className="space-y-4">
      <CardHeader
        eyebrow="Dokumentasi Visual"
        title="Foto bukti"
        description="Foto kondisi lokasi, nota, atau dokumen pendukung. Foto disimpan di perangkat dan dikirim saat tersambung."
      />
      {editable ? (
        <div className="space-y-3">
          <Field label="Keterangan foto" htmlFor="ket-foto">
            <input id="ket-foto" className={inputClass} value={keterangan} onChange={(e) => setKeterangan(e.target.value)} placeholder="Contoh: nota pembelian mesin jahit" />
          </Field>
          <Field label="Terkait komponen (opsional)" htmlFor="kmp-foto">
            <select id="kmp-foto" className={selectClass} value={komponenId} onChange={(e) => setKomponenId(e.target.value)}>
              <option value="">Seluruh kejadian</option>
              {components.map((c) => <option key={c.id} value={c.id}>{KATEGORI_LABEL[c.kategori]}</option>)}
            </select>
          </Field>
          <input ref={input} type="file" accept="image/*" capture="environment" multiple className="sr-only" id="foto-input" onChange={(e) => onFiles(e.target.files)} />
          <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Menyimpan foto…" : "Ambil atau pilih foto"}
          </Button>
          {error ? <p role="alert" className="text-sm text-notice-fg">{error}</p> : null}
          {hints.length > 0 ? (
            <Alert tone="info" title="Periksa kualitas foto">
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{hints.map((h) => <li key={h}>{h}</li>)}</ul>
              <p className="mt-2 text-sm text-muted">
                Foto tetap tersimpan. Ini perkiraan otomatis dan bisa keliru, misalnya pada dinding hangus yang polos. Anda yang menentukan perlu tidaknya mengambil ulang.
              </p>
            </Alert>
          ) : null}
        </div>
      ) : null}
      {fotos && fotos.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{fotos.map((f) => <Thumb key={f.id} f={f} editable={editable} ai={ai} />)}</div>
      ) : <p className="text-sm text-muted">Belum ada foto.</p>}
    </Card>
  );
}
