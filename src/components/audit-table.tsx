"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Card } from "@/components/ui";
import { db, type AuditLocal } from "@/lib/db/local";

const TABEL_LABEL: Record<string, string> = {
  kejadian: "Kejadian", komponen_kerugian: "Komponen", foto_bukti: "Foto bukti", ref_versi: "Versi referensi",
};
const AKSI_LABEL: Record<string, string> = { INSERT: "Dibuat", UPDATE: "Diubah", DELETE: "Dihapus" };

function fmt(v: unknown): string {
  if (v === null || v === undefined || v === "") return "kosong";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 90 ? `${s.slice(0, 90)}…` : s;
}

function Changes({ a }: { a: AuditLocal }) {
  const keys = Object.keys(a.nilaiBaru ?? a.nilaiLama ?? {});
  if (keys.length === 0) return <span className="text-muted">-</span>;
  const shown = keys.slice(0, 8);
  return (
    <ul className="space-y-0.5">
      {shown.map((k) => (
        <li key={k} className="break-words text-sm">
          <span className="font-medium">{k}</span>: <span className="text-muted">{fmt(a.nilaiLama?.[k])}</span> → {fmt(a.nilaiBaru?.[k])}
        </li>
      ))}
      {keys.length > shown.length ? <li className="text-sm text-muted">dan {keys.length - shown.length} perubahan lain</li> : null}
    </ul>
  );
}

/** Who changed what and when, with old and new values and the reference version in force. */
export function AuditTable({ recordIds, limit = 200 }: { recordIds?: string[]; limit?: number }) {
  const key = recordIds?.join(",") ?? "*";
  const rows = useLiveQuery(
    async () => {
      const all = recordIds ? await db().audit.where("recordId").anyOf(recordIds).toArray() : await db().audit.toArray();
      return all.sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, limit);
    },
    [key, limit],
    null,
  );
  const versions = useLiveQuery(async () => new Map((await db().refVersi.toArray()).map((v) => [v.id, v.label])), [], new Map<string, string>());

  if (rows === null) return <p className="text-muted">Memuat…</p>;
  if (rows.length === 0) return <Card><p className="text-muted">Belum ada perubahan tercatat.</p></Card>;
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full min-w-[40rem] text-left">
        <thead className="bg-background text-sm text-muted">
          <tr>
            <th className="p-3 font-medium">Waktu</th>
            <th className="p-3 font-medium">Oleh</th>
            <th className="p-3 font-medium">Perubahan</th>
            <th className="p-3 font-medium">Versi referensi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-t border-border align-top">
              <td className="p-3 text-sm whitespace-nowrap">{new Date(a.waktu).toLocaleString("id-ID")}</td>
              <td className="p-3 text-sm">{a.userNama || "-"}</td>
              <td className="p-3">
                <p className="text-sm font-medium">{TABEL_LABEL[a.tabel] ?? a.tabel} · {AKSI_LABEL[a.aksi]}</p>
                <Changes a={a} />
              </td>
              <td className="p-3 text-sm">{a.refVersiId ? (versions?.get(a.refVersiId) ?? a.refVersiId) : "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
