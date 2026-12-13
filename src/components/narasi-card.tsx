"use client";

import { useState } from "react";
import { Button, Card, CardHeader } from "@/components/ui";
import type { IncidentAssessment, ComponentDraft } from "@/lib/calc/assess";
import { summarize } from "@/lib/calc/summary";
import { buildNarasi, type NarasiInput } from "@/lib/narasi";

/**
 * A draft narrative for the report, built from the officer's own entries by a fixed template (no AI model, no
 * network). Read-only: the officer copies it into the report and edits it there.
 */
export function NarasiCard({
  k, assessment,
}: { k: NarasiInput & { komponen: ComponentDraft[] }; assessment: IncidentAssessment }) {
  const [copied, setCopied] = useState<"ya" | "gagal" | null>(null);
  const text = buildNarasi(k, summarize(k.komponen, assessment.perKomponen));

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("ya");
    } catch {
      setCopied("gagal");
    }
  }

  return (
    <Card className="space-y-3">
      <CardHeader
        eyebrow="Langkah 4 · Draf narasi"
        title="Ringkasan untuk laporan"
        description="Disusun dari isian Anda dengan templat tetap, tanpa AI. Periksa dan sunting sebelum dipakai di laporan. Isinya berubah mengikuti isian."
      />
      <p className="whitespace-pre-wrap rounded-xl bg-background p-4 leading-relaxed">{text}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={copy}>Salin teks</Button>
        <span role="status" className="text-sm text-muted">
          {copied === "ya" ? "Teks tersalin." : copied === "gagal" ? "Tidak dapat menyalin otomatis. Blok teks di atas lalu salin manual." : ""}
        </span>
      </div>
    </Card>
  );
}
