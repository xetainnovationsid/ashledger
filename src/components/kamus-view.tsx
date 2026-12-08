"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Card,
  cn,
  inputClass,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { KAMUS } from "@/lib/content/kamus";

/** Searchable data dictionary: every database column with its meaning, allowed values and an example. */
export function KamusView() {
  const [q, setQ] = useState("");
  const [selectedTable, setSelectedTable] = useState<string>("semua");
  const query = q.trim().toLowerCase();

  const tables = useMemo(
    () =>
      KAMUS.filter((t) => selectedTable === "semua" || t.tabel === selectedTable)
        .map((t) => ({
          ...t,
          kolom: query
            ? t.kolom.filter((k) =>
                `${t.tabel} ${t.judul} ${k.nama} ${k.arti} ${k.nilai ?? ""} ${k.contoh ?? ""}`
                  .toLowerCase()
                  .includes(query),
              )
            : t.kolom,
        }))
        .filter((t) => t.kolom.length > 0),
    [query, selectedTable],
  );

  const totalColumns = useMemo(() => tables.reduce((sum, t) => sum + t.kolom.length, 0), [tables]);

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full max-w-lg space-y-1.5">
            <label htmlFor="cari-kamus" className="block text-base font-medium text-foreground">
              Cari kolom atau arti
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="cari-kamus"
                type="search"
                className={cn(inputClass, "pl-10 pr-10")}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Contoh: nilai_final, validator, luas"
              />
              {q ? (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-surface hover:text-foreground"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
          <p className="font-mono text-xs text-muted sm:text-sm">
            Menampilkan <strong className="text-foreground">{totalColumns}</strong> kolom pada{" "}
            <strong className="text-foreground">{tables.length}</strong> tabel
          </p>
        </div>

        <div className="space-y-2 border-t border-border/70 pt-4">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-muted">Filter kategori tabel</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori tabel">
            <button
              type="button"
              onClick={() => setSelectedTable("semua")}
              aria-pressed={selectedTable === "semua"}
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-sm font-medium transition-colors",
                selectedTable === "semua"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background/70 text-muted hover:border-foreground/35 hover:text-foreground",
              )}
            >
              <span>Semua tabel</span>
              <span className="font-mono text-xs opacity-80">{KAMUS.length}</span>
            </button>
            {KAMUS.map((t) => {
              const active = selectedTable === t.tabel;
              return (
                <button
                  key={t.tabel}
                  type="button"
                  onClick={() => setSelectedTable(t.tabel)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background/70 text-muted hover:border-foreground/35 hover:text-foreground",
                  )}
                >
                  <span>{t.judul}</span>
                  <span className="font-mono text-xs opacity-75">{t.kolom.length}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {tables.length === 0 ? (
        <Alert tone="neutral" title="Tidak ada hasil">
          Tidak ada kolom yang cocok dengan kata kunci “{q}”. Coba kata kunci lain atau pilih “Semua tabel”.
        </Alert>
      ) : null}

      <div className="space-y-4">
        {tables.map((t) => (
          <details
            key={t.tabel}
            open={query !== "" || selectedTable !== "semua" || undefined}
            className="group rounded-[3px] border border-border/85 bg-surface/95"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface-elevated/60 [&::-webkit-details-marker]:hidden">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-base font-semibold text-foreground sm:text-lg">{t.judul}</span>
                <code className="rounded-[2px] border border-border bg-background/80 px-2 py-0.5 font-mono text-xs text-primary">
                  {t.tabel}
                </code>
                <Badge tone="neutral">{t.kolom.length} kolom</Badge>
              </div>
              <ChevronDown
                className="size-5 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="space-y-4 border-t border-border/80 p-5">
              <p className="text-sm leading-relaxed text-muted sm:text-base">{t.deskripsi}</p>

              {/* Desktop table view */}
              <div className="hidden md:block">
                <Table>
                  <TableHead>
                    <TableRow className="hover:bg-transparent">
                      <Th className="w-[24%]">Nama kolom</Th>
                      <Th className="w-[46%]">Arti &amp; contoh</Th>
                      <Th className="w-[30%]">Nilai yang diterima</Th>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {t.kolom.map((k) => (
                      <TableRow key={k.nama}>
                        <Td>
                          <code className="inline-block rounded-[2px] border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs font-medium text-primary">
                            {k.nama}
                          </code>
                        </Td>
                        <Td className="space-y-1">
                          <p className="text-sm leading-relaxed text-foreground">{k.arti}</p>
                          {k.contoh ? (
                            <p className="text-xs leading-relaxed text-muted">
                              <span className="font-mono uppercase tracking-wider">Contoh:</span> {k.contoh}
                            </p>
                          ) : null}
                        </Td>
                        <Td className="text-sm leading-relaxed text-muted">{k.nilai ?? "—"}</Td>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile stacked card view */}
              <ul className="space-y-3 md:hidden">
                {t.kolom.map((k) => (
                  <li
                    key={k.nama}
                    className="space-y-2 rounded-[3px] border border-border/80 bg-background/70 p-4"
                  >
                    <code className="inline-block rounded-[2px] border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs font-medium text-primary">
                      {k.nama}
                    </code>
                    <p className="text-sm leading-relaxed text-foreground">{k.arti}</p>
                    {k.contoh ? (
                      <p className="text-xs leading-relaxed text-muted">
                        <span className="font-mono uppercase tracking-wider">Contoh:</span> {k.contoh}
                      </p>
                    ) : null}
                    <div className="border-t border-border/60 pt-2 text-xs text-muted">
                      <span className="font-mono uppercase tracking-wider text-muted">Nilai diterima: </span>
                      <span className="text-foreground/90">{k.nilai ?? "—"}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
