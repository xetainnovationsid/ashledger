"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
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
import { formatNumber, jenisLabel, penyebabLabel, STATUS_LABEL } from "@/lib/labels";
import { formatRupiah, formatRupiahRingkas } from "@/lib/money";
import { lihatUrl } from "@/lib/routes";

type NonDraftStatus = Exclude<RekapRow["status"], "draft">;
type StatusFilter = NonDraftStatus | "semua";
type ColumnMode = "ringkas" | "lengkap";
type SortKey =
  | "tanggal"
  | "kecamatan"
  | "jenisObjek"
  | "penyebab"
  | "status"
  | "luasM2"
  | "nilaiFinal"
  | "taksiranTengah"
  | "nilaiSebelum"
  | "kerugianBangunan"
  | "kerugianIsi"
  | "kerugianLainnya"
  | "asetDiselamatkan"
  | "korban";
type SortDir = "asc" | "desc";

const STATUS_ORDER: NonDraftStatus[] = ["diajukan", "dikembalikan", "divalidasi", "ditutup"];
const PAGE_SIZE_OPTIONS = [10, 25, 50, 0] as const;

function statusTone(s: RekapRow["status"]): "neutral" | "info" | "notice" | "success" {
  if (s === "diajukan") return "info";
  if (s === "dikembalikan") return "notice";
  if (s === "divalidasi") return "success";
  return "neutral";
}

function penyebabText(penyebab: string | null): string {
  return penyebab ? penyebabLabel(penyebab) : "Belum ditentukan";
}

function kecamatanText(kecamatan: string): string {
  return kecamatan.trim() || "Belum dicatat";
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
        r.tanggal,
        kecamatanText(r.kecamatan),
        jenisLabel(r.jenisObjek),
        penyebabText(r.penyebab),
        STATUS_LABEL[r.status] ?? r.status,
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
        case "tanggal":
          cmp = compareText(a.tanggal, b.tanggal, sortDir);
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
        case "luasM2":
          cmp = compareNullableNumber(a.luasM2, b.luasM2, sortDir);
          break;
        case "nilaiFinal":
          cmp = compareNullableNumber(a.nilaiFinal, b.nilaiFinal, sortDir);
          break;
        case "taksiranTengah":
          cmp = compareNullableNumber(a.taksiranTengah, b.taksiranTengah, sortDir);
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
      }
      if (cmp !== 0) return cmp;
      return b.tanggal.localeCompare(a.tanggal);
    });
    return list;
  }, [filtered, sortKey, sortDir]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => ({
        luasM2: acc.luasM2 + (r.luasM2 ?? 0),
        nilaiFinal: acc.nilaiFinal + (r.nilaiFinal ?? 0),
        taksiranTengah: acc.taksiranTengah + (r.taksiranTengah ?? 0),
        nilaiSebelum: acc.nilaiSebelum + (r.nilaiSebelum ?? 0),
        kerugianBangunan: acc.kerugianBangunan + (r.kerugianBangunan ?? 0),
        kerugianIsi: acc.kerugianIsi + (r.kerugianIsi ?? 0),
        kerugianLainnya: acc.kerugianLainnya + (r.kerugianLainnya ?? 0),
        asetDiselamatkan: acc.asetDiselamatkan + (r.asetDiselamatkan ?? 0),
        korbanLuka: acc.korbanLuka + r.korbanLuka,
        korbanMeninggal: acc.korbanMeninggal + r.korbanMeninggal,
      }),
      {
        luasM2: 0,
        nilaiFinal: 0,
        taksiranTengah: 0,
        nilaiSebelum: 0,
        kerugianBangunan: 0,
        kerugianIsi: 0,
        kerugianLainnya: 0,
        asetDiselamatkan: 0,
        korbanLuka: 0,
        korbanMeninggal: 0,
      },
    );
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
      setSortDir(key === "tanggal" || key === "nilaiFinal" || key === "taksiranTengah" ? "desc" : "asc");
    }
    setPage(1);
  };

  const periodeLabel = tahun === "semua" ? "semua tahun" : `tahun ${tahun}`;

  return (
    <Card className="space-y-4">
      <CardHeader
        eyebrow="Data Tabular · Rekap"
        title="Tabel data rekap kejadian"
        description={`Rincian kejadian dari data rekap (${periodeLabel}), tingkat kecamatan tanpa alamat dan koordinat.`}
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
              placeholder="Cari tanggal, kecamatan, jenis objek, penyebab, atau status"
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
                <SortTh label="Tanggal" sortKey="tanggal" activeKey={sortKey} dir={sortDir} onSort={handleSort} />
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
                <SortTh
                  label="Luas (m²)"
                  sortKey="luasM2"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  numeric
                />
                <SortTh
                  label="Nilai final"
                  sortKey="nilaiFinal"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  numeric
                />
                <SortTh
                  label="Taksiran awal"
                  sortKey="taksiranTengah"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  numeric
                />
                {mode === "lengkap" ? (
                  <>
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
                  </>
                ) : null}
                <SortTh
                  label="Korban"
                  sortKey="korban"
                  activeKey={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  numeric
                />
                <Th className="text-right">Rincian</Th>
              </TableRow>
            </TableHead>
            <TableBody>
              {visibleRows.map((row) => (
                <TableRow key={row.id}>
                  <Td className="font-mono text-xs whitespace-nowrap sm:text-sm">{row.tanggal}</Td>
                  <Td className="font-medium whitespace-nowrap">{kecamatanText(row.kecamatan)}</Td>
                  <Td className="min-w-44">{jenisLabel(row.jenisObjek)}</Td>
                  {mode === "lengkap" ? (
                    <Td className="whitespace-nowrap text-muted">{penyebabText(row.penyebab)}</Td>
                  ) : null}
                  <Td className="whitespace-nowrap">
                    <Badge tone={statusTone(row.status)}>{STATUS_LABEL[row.status] ?? row.status}</Badge>
                  </Td>
                  <Td numeric>{row.luasM2 !== null ? formatNumber(row.luasM2, 0) : "—"}</Td>
                  <Td numeric>{row.nilaiFinal !== null ? formatRupiah(row.nilaiFinal) : "—"}</Td>
                  <Td numeric>
                    {row.taksiranTengah !== null ? (
                      <div>
                        <div>{formatRupiah(row.taksiranTengah)}</div>
                        {mode === "lengkap" && row.taksiranMin !== null && row.taksiranMax !== null ? (
                          <div className="text-xs text-muted">
                            {formatRupiahRingkas(row.taksiranMin)} – {formatRupiahRingkas(row.taksiranMax)}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      "—"
                    )}
                  </Td>
                  {mode === "lengkap" ? (
                    <>
                      <Td numeric>{row.nilaiSebelum !== null ? formatRupiah(row.nilaiSebelum) : "—"}</Td>
                      <Td numeric>{row.kerugianBangunan !== null ? formatRupiah(row.kerugianBangunan) : "—"}</Td>
                      <Td numeric>{row.kerugianIsi !== null ? formatRupiah(row.kerugianIsi) : "—"}</Td>
                      <Td numeric>{row.kerugianLainnya !== null ? formatRupiah(row.kerugianLainnya) : "—"}</Td>
                      <Td numeric>{row.asetDiselamatkan !== null ? formatRupiah(row.asetDiselamatkan) : "—"}</Td>
                    </>
                  ) : null}
                  <Td numeric>
                    {row.korbanLuka === 0 && row.korbanMeninggal === 0
                      ? "0"
                      : `${row.korbanLuka}L / ${row.korbanMeninggal}M`}
                  </Td>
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
                <Td colSpan={mode === "lengkap" ? 5 : 4} className="text-foreground">
                  Total ({formatNumber(filtered.length)} kejadian)
                </Td>
                <Td numeric>{formatNumber(totals.luasM2, 0)}</Td>
                <Td numeric className="text-primary">
                  {formatRupiah(totals.nilaiFinal)}
                </Td>
                <Td numeric>{formatRupiah(totals.taksiranTengah)}</Td>
                {mode === "lengkap" ? (
                  <>
                    <Td numeric>{formatRupiah(totals.nilaiSebelum)}</Td>
                    <Td numeric>{formatRupiah(totals.kerugianBangunan)}</Td>
                    <Td numeric>{formatRupiah(totals.kerugianIsi)}</Td>
                    <Td numeric>{formatRupiah(totals.kerugianLainnya)}</Td>
                    <Td numeric>{formatRupiah(totals.asetDiselamatkan)}</Td>
                  </>
                ) : null}
                <Td numeric>
                  {totals.korbanLuka === 0 && totals.korbanMeninggal === 0
                    ? "0"
                    : `${totals.korbanLuka}L / ${totals.korbanMeninggal}M`}
                </Td>
                <Td />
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
