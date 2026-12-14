"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  FilterChip,
  SearchInput,
  selectClass,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import type { RekapRow } from "@/lib/calc/dashboard";
import { BASIS_LABEL, cleanVersionLabel, formatNumber, jenisLabel, penyebabLabel, STATUS_LABEL } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { lihatUrl } from "@/lib/routes";
import { humanizeSyncError } from "@/lib/sync/error-messages";

type NonDraftStatus = Exclude<RekapRow["status"], "draft">;
type StatusFilter = NonDraftStatus | "semua";
type ColumnMode = "ringkas" | "lengkap";
type SortKey =
  | "id"
  | "tanggal"
  | "jam"
  | "kecamatan"
  | "jenisObjek"
  | "penyebab"
  | "status"
  | "penilai"
  | "refLabel"
  | "komponen"
  | "luasM2"
  | "nilaiPerM2"
  | "nilaiFinal"
  | "taksiranMin"
  | "taksiranTengah"
  | "taksiranMax"
  | "nilaiSebelum"
  | "kerugianBangunan"
  | "kerugianIsi"
  | "kerugianLainnya"
  | "asetDiselamatkan"
  | "korban"
  | "korbanLuka"
  | "korbanMeninggal"
  | "ditutupPada"
  | "syncState"
  | "updatedAt";
type SortDir = "asc" | "desc";

const STATUS_ORDER: NonDraftStatus[] = ["diajukan", "dikembalikan", "divalidasi", "ditutup"];
const PAGE_SIZE_OPTIONS = [10, 25, 50, 0] as const;

const SYNC_LABEL: Record<NonNullable<RekapRow["syncState"]>, string> = {
  lokal: "Lokal",
  menunggu: "Menunggu sync",
  tersinkron: "Tersinkron",
  konflik: "Konflik",
};

function statusTone(s: RekapRow["status"]): "neutral" | "info" | "notice" | "success" {
  if (s === "diajukan") return "info";
  if (s === "dikembalikan") return "notice";
  if (s === "divalidasi") return "success";
  return "neutral";
}

function syncTone(s: NonNullable<RekapRow["syncState"]>): "neutral" | "info" | "notice" | "success" {
  if (s === "tersinkron") return "success";
  if (s === "menunggu") return "info";
  if (s === "konflik") return "notice";
  return "neutral";
}

function penyebabText(penyebab: string | null): string {
  return penyebab ? penyebabLabel(penyebab) : "Belum ditentukan";
}

function kecamatanText(kecamatan: string): string {
  return kecamatan.trim() || "Belum dicatat";
}

function formatIsoShort(iso: string | null): string {
  if (!iso) return "—";
  const datePart = iso.slice(0, 10);
  const timePart = iso.length >= 16 ? iso.slice(11, 16) : "";
  return timePart ? `${datePart} ${timePart}` : datePart;
}

function formatBasisList(basis: string[]): string {
  if (basis.length === 0) return "—";
  return basis.map((b) => BASIS_LABEL[b] ?? b).join(", ");
}

function compareNullableNumber(a: number | null, b: number | null, dir: SortDir): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === "asc" ? a - b : b - a;
}

function compareText(a: string, b: string, dir: SortDir): number {
  const cmp = a.localeCompare(b, "id");
  return dir === "asc" ? cmp : -cmp;
}

function SortTh({
  label,
  sortKey,
  activeKey,
  dir,
  onSort,
  numeric = false,
}: {
  label: string;
  sortKey: SortKey;
  activeKey: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
  numeric?: boolean;
}) {
  const active = activeKey === sortKey;
  const ariaSort = active ? (dir === "asc" ? "ascending" : "descending") : "none";
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <Th numeric={numeric} aria-sort={ariaSort}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex cursor-pointer items-center gap-1 rounded py-0.5 font-medium transition-colors hover:text-foreground ${
          active ? "text-foreground" : "text-muted"
        } ${numeric ? "flex-row-reverse" : ""}`}
      >
        <span>{label}</span>
        <Icon className={`size-3.5 shrink-0 ${active ? "text-primary" : "opacity-55"}`} aria-hidden="true" />
      </button>
    </Th>
  );
}

function IdCell({ id, full }: { id: string; full: boolean }) {
  const [copied, setCopied] = useState(false);
  const display = full ? id : id.length > 10 ? `${id.slice(0, 8)}…` : id;

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable in restricted contexts.
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <code
        title={id}
        className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-foreground"
      >
        {display}
      </code>
      <button
        type="button"
        onClick={copyId}
        aria-label={copied ? `ID ${id} disalin` : `Salin ID ${id}`}
        title={copied ? "Disalin" : "Salin ID"}
        className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
      >
        {copied ? <Check className="size-3.5 text-success-fg" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      </button>
    </div>
  );
}

export function RekapTabular({ rows, tahun }: { rows: RekapRow[]; tahun: string }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("semua");
  const [mode, setMode] = useState<ColumnMode>("ringkas");
  const [sortKey, setSortKey] = useState<SortKey>("tanggal");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  const statusCounts = useMemo(() => {
    const counts: Record<NonDraftStatus, number> = {
      diajukan: 0,
      dikembalikan: 0,
      divalidasi: 0,
      ditutup: 0,
    };
    for (const r of rows) {
      if (r.status !== "draft") counts[r.status] += 1;
    }
    return counts;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "semua" && r.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        r.id,
        r.tanggal,
        r.jam ?? "",
        kecamatanText(r.kecamatan),
        jenisLabel(r.jenisObjek),
        penyebabText(r.penyebab),
        STATUS_LABEL[r.status] ?? r.status,
        r.penilai ?? "",
        r.refLabel ? cleanVersionLabel(r.refLabel) : "",
        formatBasisList(r.basisPenilaian),
        r.syncState ? SYNC_LABEL[r.syncState] : "",
        r.taksirCepat ? "taksir cepat" : "",
        r.pendataanBerlanjut ? "dalam pendataan" : "",
        r.isDummy ? "data contoh" : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, query, statusFilter]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "id":
          cmp = compareText(a.id, b.id, sortDir);
          break;
        case "tanggal":
          cmp = compareText(`${a.tanggal} ${a.jam ?? ""}`, `${b.tanggal} ${b.jam ?? ""}`, sortDir);
          break;
        case "jam":
          cmp = compareText(a.jam ?? "", b.jam ?? "", sortDir);
          break;
        case "kecamatan":
          cmp = compareText(kecamatanText(a.kecamatan), kecamatanText(b.kecamatan), sortDir);
          break;
        case "jenisObjek":
          cmp = compareText(jenisLabel(a.jenisObjek), jenisLabel(b.jenisObjek), sortDir);
          break;
        case "penyebab":
          cmp = compareText(penyebabText(a.penyebab), penyebabText(b.penyebab), sortDir);
          break;
        case "status":
          cmp = compareText(STATUS_LABEL[a.status] ?? a.status, STATUS_LABEL[b.status] ?? b.status, sortDir);
          break;
        case "penilai":
          cmp = compareText(a.penilai ?? "", b.penilai ?? "", sortDir);
          break;
        case "refLabel":
          cmp = compareText(
            a.refLabel ? cleanVersionLabel(a.refLabel) : "",
            b.refLabel ? cleanVersionLabel(b.refLabel) : "",
            sortDir,
          );
          break;
        case "komponen":
          cmp = sortDir === "asc" ? a.jumlahKomponenDitaksir - b.jumlahKomponenDitaksir : b.jumlahKomponenDitaksir - a.jumlahKomponenDitaksir;
          break;
        case "luasM2":
          cmp = compareNullableNumber(a.luasM2, b.luasM2, sortDir);
          break;
        case "nilaiPerM2":
          cmp = compareNullableNumber(a.nilaiPerM2, b.nilaiPerM2, sortDir);
          break;
        case "nilaiFinal":
          cmp = compareNullableNumber(a.nilaiFinal, b.nilaiFinal, sortDir);
          break;
        case "taksiranMin":
          cmp = compareNullableNumber(a.taksiranMin, b.taksiranMin, sortDir);
          break;
        case "taksiranTengah":
          cmp = compareNullableNumber(a.taksiranTengah, b.taksiranTengah, sortDir);
          break;
        case "taksiranMax":
          cmp = compareNullableNumber(a.taksiranMax, b.taksiranMax, sortDir);
          break;
        case "nilaiSebelum":
          cmp = compareNullableNumber(a.nilaiSebelum, b.nilaiSebelum, sortDir);
          break;
        case "kerugianBangunan":
          cmp = compareNullableNumber(a.kerugianBangunan, b.kerugianBangunan, sortDir);
          break;
        case "kerugianIsi":
          cmp = compareNullableNumber(a.kerugianIsi, b.kerugianIsi, sortDir);
          break;
        case "kerugianLainnya":
          cmp = compareNullableNumber(a.kerugianLainnya, b.kerugianLainnya, sortDir);
          break;
        case "asetDiselamatkan":
          cmp = compareNullableNumber(a.asetDiselamatkan, b.asetDiselamatkan, sortDir);
          break;
        case "korban": {
          const ka = a.korbanLuka + a.korbanMeninggal;
          const kb = b.korbanLuka + b.korbanMeninggal;
          cmp = sortDir === "asc" ? ka - kb : kb - ka;
          break;
        }
        case "korbanLuka":
          cmp = sortDir === "asc" ? a.korbanLuka - b.korbanLuka : b.korbanLuka - a.korbanLuka;
          break;
        case "korbanMeninggal":
          cmp = sortDir === "asc" ? a.korbanMeninggal - b.korbanMeninggal : b.korbanMeninggal - a.korbanMeninggal;
          break;
        case "ditutupPada":
          cmp = compareText(a.ditutupPada ?? "", b.ditutupPada ?? "", sortDir);
          break;
        case "syncState":
          cmp = compareText(a.syncState ?? "", b.syncState ?? "", sortDir);
          break;
        case "updatedAt":
          cmp = compareText(a.updatedAt ?? "", b.updatedAt ?? "", sortDir);
          break;
      }
      if (cmp !== 0) return cmp;
      return b.tanggal.localeCompare(a.tanggal);
    });
    return list;
  }, [filtered, sortKey, sortDir]);

  const totals = useMemo(() => {
    let sumNilaiPairs = 0;
    let sumLuasPairs = 0;
    const acc = {
      luasM2: 0,
      nilaiFinal: 0,
      taksiranMin: 0,
      taksiranTengah: 0,
      taksiranMax: 0,
      nilaiSebelum: 0,
      kerugianBangunan: 0,
      kerugianIsi: 0,
      kerugianLainnya: 0,
      asetDiselamatkan: 0,
      korbanLuka: 0,
      korbanMeninggal: 0,
    };
    for (const r of filtered) {
      acc.luasM2 += r.luasM2 ?? 0;
      acc.nilaiFinal += r.nilaiFinal ?? 0;
      acc.taksiranMin += r.taksiranMin ?? 0;
      acc.taksiranTengah += r.taksiranTengah ?? 0;
      acc.taksiranMax += r.taksiranMax ?? 0;
      acc.nilaiSebelum += r.nilaiSebelum ?? 0;
      acc.kerugianBangunan += r.kerugianBangunan ?? 0;
      acc.kerugianIsi += r.kerugianIsi ?? 0;
      acc.kerugianLainnya += r.kerugianLainnya ?? 0;
      acc.asetDiselamatkan += r.asetDiselamatkan ?? 0;
      acc.korbanLuka += r.korbanLuka;
      acc.korbanMeninggal += r.korbanMeninggal;
      const effective = r.nilaiFinal ?? r.taksiranTengah;
      if (effective !== null && (r.luasM2 ?? 0) > 0) {
        sumNilaiPairs += effective;
        sumLuasPairs += r.luasM2 as number;
      }
    }
    return {
      ...acc,
      nilaiPerM2: sumLuasPairs > 0 ? Math.round(sumNilaiPairs / sumLuasPairs) : null,
    };
  }, [filtered]);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const currentPage = Math.min(page, totalPages);
  const startIndex = pageSize > 0 ? (currentPage - 1) * pageSize : 0;
  const visibleRows = pageSize > 0 ? sorted.slice(startIndex, startIndex + pageSize) : sorted;

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(
        key === "tanggal" ||
          key === "updatedAt" ||
          key === "ditutupPada" ||
          key === "nilaiFinal" ||
          key === "taksiranTengah" ||
          key === "nilaiPerM2"
          ? "desc"
          : "asc",
      );
    }
    setPage(1);
  };

  const periodeLabel = tahun === "semua" ? "semua tahun" : `tahun ${tahun}`;

  return (
    <Card className="space-y-4">
      <CardHeader
        eyebrow="Data Tabular · Rekap"
        title="Tabel data rekap kejadian"
        description={`Rincian kejadian dari data rekap (${periodeLabel}) beserta ID, penilai, komponen, basis penilaian, dan nilai kerugian. Tingkat kecamatan, tanpa alamat dan koordinat.`}
        action={
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Mode kolom tabel">
            <FilterChip active={mode === "ringkas"} onClick={() => setMode("ringkas")}>
              Ringkas
            </FilterChip>
            <FilterChip active={mode === "lengkap"} onClick={() => setMode("lengkap")}>
              Lengkap
            </FilterChip>
          </div>
        }
      />

      <div className="space-y-3 border-t border-border/70 pt-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full max-w-md">
            <label htmlFor="cari-rekap-tabular" className="sr-only">
              Cari data rekap
            </label>
            <SearchInput
              id="cari-rekap-tabular"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              onClear={() => {
                setQuery("");
                setPage(1);
              }}
              clearLabel="Hapus pencarian tabel rekap"
              placeholder="Cari ID, tanggal, kecamatan, penilai, objek, penyebab, basis…"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="ukuran-halaman-rekap" className="text-sm text-muted whitespace-nowrap">
              Baris per halaman
            </label>
            <select
              id="ukuran-halaman-rekap"
              className={`${selectClass} w-auto min-w-24 py-2 text-sm`}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 0 ? "Semua" : `${opt} baris`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status rekap">
            <FilterChip
              active={statusFilter === "semua"}
              count={rows.length}
              onClick={() => {
                setStatusFilter("semua");
                setPage(1);
              }}
            >
              Semua
            </FilterChip>
            {STATUS_ORDER.map((s) => (
              <FilterChip
                key={s}
                active={statusFilter === s}
                count={statusCounts[s]}
                onClick={() => {
                  setStatusFilter(s);
                  setPage(1);
                }}
              >
                {STATUS_LABEL[s]}
              </FilterChip>
            ))}
          </div>
          <p className="font-mono text-xs text-muted">
            Menampilkan <strong className="text-foreground">{formatNumber(visibleRows.length)}</strong> dari{" "}
            <strong className="text-foreground">{formatNumber(filtered.length)}</strong> kejadian
            {filtered.length !== rows.length ? ` (total rekap ${formatNumber(rows.length)})` : ""}
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Alert tone="neutral" title="Tidak ada baris yang cocok">
          Ubah kata kunci pencarian atau pilih status lain untuk melihat data tabular rekap.
        </Alert>
      ) : (
        <>
          <Table>
            <TableHead>
              <TableRow className="hover:bg-transparent">
                <Th numeric>No</Th>
                <SortTh label="ID" sortKey="id" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                <SortTh label="Tanggal" sortKey="tanggal" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                {mode === "lengkap" ? (
                  <SortTh label="Jam" sortKey="jam" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                ) : null}
                <SortTh label="Kecamatan" sortKey="kecamatan" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                <SortTh
                  label="Jenis objek"
                  sortKey="jenisObjek"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                />
                {mode === "lengkap" ? (
                  <SortTh label="Penyebab" sortKey="penyebab" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                ) : null}
                <SortTh label="Status" sortKey="status" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                <SortTh label="Penilai" sortKey="penilai" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
                {mode === "lengkap" ? (
                  <>
                    <Th>Keterangan</Th>
                    <SortTh
                      label="Versi referensi"
                      sortKey="refLabel"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                  </>
                ) : null}
                <SortTh
                  label="Komponen"
                  sortKey="komponen"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                />
                {mode === "lengkap" ? <Th>Basis penilaian</Th> : null}
                <SortTh
                  label="Luas (m²)"
                  sortKey="luasM2"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  numeric
                />
                {mode === "lengkap" ? (
                  <SortTh
                    label="Nilai / m²"
                    sortKey="nilaiPerM2"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={handleSort}
                    numeric
                  />
                ) : null}
                <SortTh
                  label="Nilai final"
                  sortKey="nilaiFinal"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  numeric
                />
                {mode === "lengkap" ? (
                  <>
                    <SortTh
                      label="Taksiran min"
                      sortKey="taksiranMin"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Taksiran tengah"
                      sortKey="taksiranTengah"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Taksiran maks"
                      sortKey="taksiranMax"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Nilai sebelum"
                      sortKey="nilaiSebelum"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Bangunan"
                      sortKey="kerugianBangunan"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Isi / mesin / stok"
                      sortKey="kerugianIsi"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Lainnya"
                      sortKey="kerugianLainnya"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Diselamatkan"
                      sortKey="asetDiselamatkan"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Luka"
                      sortKey="korbanLuka"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Meninggal"
                      sortKey="korbanMeninggal"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Ditutup pada"
                      sortKey="ditutupPada"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                    <SortTh
                      label="Sinkronisasi"
                      sortKey="syncState"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                    <SortTh
                      label="Diperbarui"
                      sortKey="updatedAt"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                    />
                  </>
                ) : (
                  <>
                    <SortTh
                      label="Taksiran awal"
                      sortKey="taksiranTengah"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                    <SortTh
                      label="Korban"
                      sortKey="korban"
                      activeKey={sortKey}
                      dir={sortDir}
                      onSort={handleSort}
                      numeric
                    />
                  </>
                )}
                <Th className="text-right">Rincian</Th>
              </TableRow>
            </TableHead>
            <TableBody>
              {visibleRows.map((row, idx) => (
                <TableRow key={row.id}>
                  <Td numeric className="text-muted">
                    {formatNumber(startIndex + idx + 1)}
                  </Td>
                  <Td>
                    <IdCell id={row.id} full={mode === "lengkap"} />
                  </Td>
                  <Td className="font-mono text-xs whitespace-nowrap sm:text-sm">
                    <div>{row.tanggal}</div>
                    {mode === "ringkas" && row.jam ? (
                      <div className="text-xs text-muted">{row.jam}</div>
                    ) : null}
                  </Td>
                  {mode === "lengkap" ? (
                    <Td className="font-mono text-xs whitespace-nowrap text-muted sm:text-sm">{row.jam ?? "—"}</Td>
                  ) : null}
                  <Td className="font-medium whitespace-nowrap">{kecamatanText(row.kecamatan)}</Td>
                  <Td className="min-w-44">{jenisLabel(row.jenisObjek)}</Td>
                  {mode === "lengkap" ? (
                    <Td className="whitespace-nowrap text-muted">{penyebabText(row.penyebab)}</Td>
                  ) : null}
                  <Td className="whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={statusTone(row.status)}>{STATUS_LABEL[row.status] ?? row.status}</Badge>
                      {mode === "ringkas" && row.taksirCepat ? <Badge tone="notice">Cepat</Badge> : null}
                      {mode === "ringkas" && row.isDummy ? <Badge tone="neutral">Contoh</Badge> : null}
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{row.penilai ?? "—"}</Td>
                  {mode === "lengkap" ? (
                    <>
                      <Td className="whitespace-nowrap">
                        <div className="flex flex-wrap gap-1">
                          {row.taksirCepat ? <Badge tone="notice">Taksir cepat</Badge> : null}
                          {row.pendataanBerlanjut ? (
                            <Badge tone="info">
                              Pendataan{row.tindakLanjutTanggal ? ` · ${row.tindakLanjutTanggal}` : ""}
                            </Badge>
                          ) : null}
                          {row.isDummy ? <Badge tone="neutral">Data contoh</Badge> : null}
                          {!row.taksirCepat && !row.pendataanBerlanjut && !row.isDummy ? (
                            <span className="text-muted">—</span>
                          ) : null}
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap text-xs text-muted sm:text-sm">
                        {row.refLabel ? cleanVersionLabel(row.refLabel) : "—"}
                      </Td>
                    </>
                  ) : null}
                  <Td className="font-mono text-xs whitespace-nowrap text-muted sm:text-sm">
                    {row.jumlahKomponenDitaksir > 0
                      ? `${row.jumlahKomponenFinal}/${row.jumlahKomponenDitaksir} final`
                      : "0 ditaksir"}
                    {mode === "lengkap" && row.jumlahKomponen !== row.jumlahKomponenDitaksir
                      ? ` (${row.jumlahKomponen} total)`
                      : ""}
                  </Td>
                  {mode === "lengkap" ? (
                    <Td className="min-w-44 text-xs text-muted sm:text-sm">{formatBasisList(row.basisPenilaian)}</Td>
                  ) : null}
                  <Td numeric>{row.luasM2 !== null ? formatNumber(row.luasM2, 0) : "—"}</Td>
                  {mode === "lengkap" ? (
                    <Td numeric>{row.nilaiPerM2 !== null ? formatRupiah(row.nilaiPerM2) : "—"}</Td>
                  ) : null}
                  <Td numeric>{row.nilaiFinal !== null ? formatRupiah(row.nilaiFinal) : "—"}</Td>
                  {mode === "lengkap" ? (
                    <>
                      <Td numeric>{row.taksiranMin !== null ? formatRupiah(row.taksiranMin) : "—"}</Td>
                      <Td numeric>{row.taksiranTengah !== null ? formatRupiah(row.taksiranTengah) : "—"}</Td>
                      <Td numeric>{row.taksiranMax !== null ? formatRupiah(row.taksiranMax) : "—"}</Td>
                      <Td numeric>{row.nilaiSebelum !== null ? formatRupiah(row.nilaiSebelum) : "—"}</Td>
                      <Td numeric>{row.kerugianBangunan !== null ? formatRupiah(row.kerugianBangunan) : "—"}</Td>
                      <Td numeric>{row.kerugianIsi !== null ? formatRupiah(row.kerugianIsi) : "—"}</Td>
                      <Td numeric>{row.kerugianLainnya !== null ? formatRupiah(row.kerugianLainnya) : "—"}</Td>
                      <Td numeric>{row.asetDiselamatkan !== null ? formatRupiah(row.asetDiselamatkan) : "—"}</Td>
                      <Td numeric>{formatNumber(row.korbanLuka)}</Td>
                      <Td numeric>{formatNumber(row.korbanMeninggal)}</Td>
                      <Td className="font-mono text-xs whitespace-nowrap text-muted">
                        {formatIsoShort(row.ditutupPada)}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {row.syncState === "konflik" || (row.syncState === "menunggu" && row.syncError) ? (
                          <div className="group relative inline-block">
                            <span
                              tabIndex={0}
                              title={humanizeSyncError(row.syncError)}
                              className="inline-flex cursor-help items-center rounded-full focus:outline-none focus:ring-2 focus:ring-primary/40"
                            >
                              <Badge tone={syncTone(row.syncState)}>{SYNC_LABEL[row.syncState]}</Badge>
                            </span>
                            <div
                              role="tooltip"
                              className="pointer-events-none invisible absolute right-0 bottom-full z-30 mb-2 w-72 rounded-xl border border-border bg-surface p-3 text-xs leading-relaxed whitespace-normal text-foreground opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
                            >
                              <p className="font-semibold text-notice-fg">
                                {row.syncState === "konflik" ? "Kenapa data ini bentrok?" : "Kenapa belum terkirim?"}
                              </p>
                              <p className="mt-1 text-foreground/90">{humanizeSyncError(row.syncError)}</p>
                              <p className="mt-1.5 text-[11px] text-muted">
                                Klik <strong>Lihat</strong> di kanan untuk memeriksa atau memilih versi data.
                              </p>
                            </div>
                          </div>
                        ) : row.syncState ? (
                          <Badge tone={syncTone(row.syncState)}>{SYNC_LABEL[row.syncState]}</Badge>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </Td>
                      <Td className="font-mono text-xs whitespace-nowrap text-muted">
                        {formatIsoShort(row.updatedAt)}
                      </Td>
                    </>
                  ) : (
                    <>
                      <Td numeric>{row.taksiranTengah !== null ? formatRupiah(row.taksiranTengah) : "—"}</Td>
                      <Td numeric>
                        {row.korbanLuka === 0 && row.korbanMeninggal === 0
                          ? "0"
                          : `${row.korbanLuka}L / ${row.korbanMeninggal}M`}
                      </Td>
                    </>
                  )}
                  <Td className="text-right whitespace-nowrap">
                    <Link
                      href={lihatUrl(row.id)}
                      className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                    >
                      <span>Lihat</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Td>
                </TableRow>
              ))}
            </TableBody>
            <tfoot className="border-t-2 border-border bg-surface-elevated/60 font-semibold">
              <TableRow className="hover:bg-transparent">
                <Td colSpan={mode === "lengkap" ? 13 : 8} className="text-foreground">
                  Total ({formatNumber(filtered.length)} kejadian)
                </Td>
                <Td numeric>{formatNumber(totals.luasM2, 0)}</Td>
                {mode === "lengkap" ? (
                  <Td numeric>{totals.nilaiPerM2 !== null ? formatRupiah(totals.nilaiPerM2) : "—"}</Td>
                ) : null}
                <Td numeric className="text-primary">
                  {formatRupiah(totals.nilaiFinal)}
                </Td>
                {mode === "lengkap" ? (
                  <>
                    <Td numeric>{formatRupiah(totals.taksiranMin)}</Td>
                    <Td numeric>{formatRupiah(totals.taksiranTengah)}</Td>
                    <Td numeric>{formatRupiah(totals.taksiranMax)}</Td>
                    <Td numeric>{formatRupiah(totals.nilaiSebelum)}</Td>
                    <Td numeric>{formatRupiah(totals.kerugianBangunan)}</Td>
                    <Td numeric>{formatRupiah(totals.kerugianIsi)}</Td>
                    <Td numeric>{formatRupiah(totals.kerugianLainnya)}</Td>
                    <Td numeric>{formatRupiah(totals.asetDiselamatkan)}</Td>
                    <Td numeric>{formatNumber(totals.korbanLuka)}</Td>
                    <Td numeric>{formatNumber(totals.korbanMeninggal)}</Td>
                    <Td colSpan={4} />
                  </>
                ) : (
                  <>
                    <Td numeric>{formatRupiah(totals.taksiranTengah)}</Td>
                    <Td numeric>
                      {totals.korbanLuka === 0 && totals.korbanMeninggal === 0
                        ? "0"
                        : `${totals.korbanLuka}L / ${totals.korbanMeninggal}M`}
                    </Td>
                    <Td />
                  </>
                )}
              </TableRow>
            </tfoot>
          </Table>

          {pageSize > 0 && totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-sm text-muted">
                Halaman <strong className="font-mono text-foreground">{currentPage}</strong> dari{" "}
                <strong className="font-mono text-foreground">{totalPages}</strong>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}
