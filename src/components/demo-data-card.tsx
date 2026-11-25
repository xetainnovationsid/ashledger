"use client";

import { useState } from "react";
import { Badge, Button, Card } from "@/components/ui";
import { useActor } from "@/lib/db/hooks";
import { loadDemoData, removeDemoData } from "@/lib/db/demo";
import { WorkflowError } from "@/lib/db/local";

/** Admin tool: load or remove ten clearly flagged dummy incidents for demonstrations. */
export function DemoDataCard() {
  const { actor } = useActor();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!actor) return null;

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    try {
      setMsg(await fn());
    } catch (e) {
      setMsg(e instanceof WorkflowError ? e.message : "Tindakan belum berhasil.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-semibold">Data contoh untuk demonstrasi</h2>
        <Badge tone="notice">Data dummy</Badge>
      </div>
      <p className="text-sm text-muted">
        Memuat 10 kejadian rekaan dengan berbagai jenis objek dan status. Semuanya bertanda “Data contoh”; nilainya dihitung
        dengan rumus dan data referensi yang aktif. Hapus kapan saja sebelum dipakai untuk data sesungguhnya.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => run(async () => `${await loadDemoData(actor)} kejadian contoh dimuat.`)}>Muat 10 kejadian contoh</Button>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
          if (!window.confirm("Hapus semua kejadian bertanda data contoh dari perangkat ini?")) return "Dibatalkan.";
          return `${await removeDemoData(actor)} kejadian contoh dihapus.`;
        })}>Hapus data contoh</Button>
      </div>
      {msg ? <p role="status" className="text-sm">{msg}</p> : null}
    </Card>
  );
}
