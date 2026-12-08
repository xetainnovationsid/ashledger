"use client";

import { useLiveQuery } from "dexie-react-hooks";
import {
  Alert,
  Badge,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { db, type AuditLocal } from "@/lib/db/local";

const TABEL_LABEL: Record<string, string> = {
  kejadian: "Kejadian",
  komponen_kerugian: "Komponen",
  foto_bukti: "Foto bukti",
  ref_versi: "Versi referensi",
};

const AKSI_LABEL: Record<string, string> = {
  INSERT: "Dibuat",
  UPDATE: "Diubah",
  DELETE: "Dihapus",
};

function aksiTone(aksi: string): "info" | "neutral" | "notice" {
  if (aksi === "INSERT") return "info";
  if (aksi === "DELETE") return "notice";
  return "neutral";
}

function cleanVersionLabel(label: string): string {
  return label.replace(/\s*\(placeholder\)/gi, "").trim();
}

function fmt(v: unknown): string {
  if (v === null || v === undefined || v === "") return "kosong";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 90 ? `${s.slice(0, 90)}…` : s;
}

function Changes({ a }: { a: AuditLocal }) {
  const keys = Object.keys(a.nilaiBaru ?? a.nilaiLama ?? {});
  if (keys.length === 0) return <span className="text-muted">—</span>;
  const shown = keys.slice(0, 8);
  return (
    <ul className="mt-1.5 space-y-1">
      {shown.map((k) => (
        <li key={k} className="break-words text-xs leading-relaxed sm:text-sm">
          <code className="rounded-[2px] bg-background/80 px-1 py-0.5 font-mono text-xs text-primary">{k}</code>:{" "}
          <span className="text-muted">{fmt(a.nilaiLama?.[k])}</span>{" "}
          <span className="text-muted" aria-hidden="true">→</span>{" "}
          <span className="text-foreground">{fmt(a.nilaiBaru?.[k])}</span>
        </li>
      ))}
      {keys.length > shown.length ? (
        <li className="text-xs text-muted">dan {keys.length - shown.length} perubahan lain</li>
      ) : null}
    </ul>
  );
}

/** Who changed what and when, with old and new values and the reference version in force. */
export function AuditTable({ recordIds, limit = 200 }: { recordIds?: string[]; limit?: number }) {
  const key = recordIds?.join(",") ?? "*";
  const rows = useLiveQuery(
    async () => {
      const all = recordIds
        ? await db().audit.where("recordId").anyOf(recordIds).toArray()
        : await db().audit.toArray();
      return all.sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, limit);
    },
    [key, limit],
    null,
  );
  const versions = useLiveQuery(
    async () => new Map((await db().refVersi.toArray()).map((v) => [v.id, v.label])),
    [],
    new Map<string, string>(),
  );

  if (rows === null) return <p className="text-muted">Memuat…</p>;
  if (rows.length === 0) {
    return (
      <Alert tone="neutral" title="Belum ada riwayat">
        Belum ada perubahan tercatat.
      </Alert>
    );
  }

  return (
    <Table>
      <TableHead>
        <TableRow className="hover:bg-transparent">
          <Th>Waktu</Th>
          <Th>Oleh</Th>
          <Th>Perubahan</Th>
          <Th>Versi referensi</Th>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((a) => (
          <TableRow key={a.id}>
            <Td className="font-mono text-xs whitespace-nowrap text-muted sm:text-sm">
              {new Date(a.waktu).toLocaleString("id-ID")}
            </Td>
            <Td className="text-sm font-medium whitespace-nowrap">{a.userNama || "—"}</Td>
            <Td>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{TABEL_LABEL[a.tabel] ?? a.tabel}</span>
                <Badge tone={aksiTone(a.aksi)}>{AKSI_LABEL[a.aksi] ?? a.aksi}</Badge>
              </div>
              <Changes a={a} />
            </Td>
            <Td className="text-xs text-muted sm:text-sm">
              {a.refVersiId ? cleanVersionLabel(versions?.get(a.refVersiId) ?? a.refVersiId) : "—"}
            </Td>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
