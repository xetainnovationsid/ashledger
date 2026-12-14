"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { useSession } from "@/lib/auth/session";
import { fetchServerAudit, type AuditView } from "@/lib/db/audit-remote";
import { db } from "@/lib/db/local";
import { cleanVersionLabel } from "@/lib/labels";
import { supabaseBrowser } from "@/lib/supabase/client";
import { canSync } from "@/lib/sync/client";

const TABEL_LABEL: Record<string, string> = {
  kejadian: "Kejadian",
  komponen_kerugian: "Komponen",
  foto_bukti: "Foto bukti",
  ref_versi: "Versi referensi",
  profiles: "Akun pengguna",
};

const AKSI_LABEL: Record<string, string> = {
  INSERT: "Dibuat",
  UPDATE: "Diubah",
  DELETE: "Dihapus",
  UBAH_PERAN: "Peran diubah",
  UBAH_NAMA: "Nama diubah",
};

function aksiTone(aksi: string): "info" | "neutral" | "notice" {
  if (aksi === "INSERT" || aksi === "UBAH_PERAN" || aksi === "UBAH_NAMA") return "info";
  if (aksi === "DELETE") return "notice";
  return "neutral";
}

function fmt(v: unknown): string {
  if (v === null || v === undefined || v === "") return "kosong";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 90 ? `${s.slice(0, 90)}…` : s;
}

function Changes({ a }: { a: AuditView }) {
  const keys = Object.keys(a.nilaiBaru ?? a.nilaiLama ?? {});
  if (keys.length === 0) return <span className="text-muted">—</span>;
  const shown = keys.slice(0, 8);
  return (
    <ul className="mt-1.5 space-y-1">
      {shown.map((k) => (
        <li key={k} className="break-words text-xs leading-relaxed sm:text-sm">
          <code className="rounded-full bg-background/80 px-1 py-0.5 font-mono text-xs text-primary">{k}</code>:{" "}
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

/**
 * Who changed what and when, with old and new values and the reference version in force.
 * On the system-wide page, Pimpinan and System Admin see every user's changes from the server log;
 * everyone else (and the per-incident view) shows this device's own history.
 */
export function AuditTable({ recordIds, limit = 200 }: { recordIds?: string[]; limit?: number }) {
  const { session } = useSession();
  const useServer = canSync(session) && (session?.role === "pimpinan" || session?.role === "system_admin");
  const [reload, setReload] = useState(0);
  const [server, setServer] = useState<{ rows: AuditView[] | null; error: string | null }>({ rows: null, error: null });

  useEffect(() => {
    if (!useServer) return;
    let active = true;
    fetchServerAudit(supabaseBrowser(), limit)
      .then((rows) => {
        if (active) setServer({ rows, error: null });
      })
      .catch((e: unknown) => {
        if (active) setServer((prev) => ({ rows: prev.rows, error: e instanceof Error ? e.message : "Gagal memuat log dari server." }));
      });
    return () => {
      active = false;
    };
  }, [useServer, limit, reload]);

  const key = recordIds?.join(",") ?? "*";
  const localRows = useLiveQuery(
    async () => {
      const all = recordIds
        ? await db().audit.where("recordId").anyOf(recordIds).toArray()
        : await db().audit.toArray();
      return all.sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, limit);
    },
    [key, limit],
    null,
  );
  const serverFiltered =
    useServer && server.rows
      ? recordIds
        ? server.rows.filter((r) => recordIds.includes(r.recordId))
        : server.rows
      : null;
  const rows: AuditView[] | null = serverFiltered ?? localRows;
  const versions = useLiveQuery(
    async () => new Map((await db().refVersi.toArray()).map((v) => [v.id, v.label])),
    [],
    new Map<string, string>(),
  );

  if (rows === null) return <p className="text-muted">Memuat…</p>;
  const serverNote = useServer && !recordIds ? (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {server.rows
            ? `Log sistem dari server: perubahan semua pengguna (${rows.length} terbaru).`
            : "Log server belum tersedia; menampilkan riwayat di perangkat ini."}
        </p>
        <Button variant="secondary" size="sm" onClick={() => setReload((n) => n + 1)}>
          <RefreshCw className="size-4" aria-hidden="true" />
          <span>Muat ulang</span>
        </Button>
      </div>
      {server.error ? <Alert tone="notice">{`Log server belum dapat dimuat: ${server.error}`}</Alert> : null}
    </div>
  ) : null;
  if (rows.length === 0) {
    return (
      <>
        {serverNote}
        <Alert tone="neutral" title="Belum ada riwayat">
          Belum ada perubahan tercatat.
        </Alert>
      </>
    );
  }

  return (
    <>
    {serverNote}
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
    </>
  );
}
