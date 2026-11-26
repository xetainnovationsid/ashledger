"use client";

import { useMemo, useState } from "react";
import { inputClass } from "@/components/ui";
import { KAMUS } from "@/lib/content/kamus";

/** Searchable data dictionary: every database column with its meaning, allowed values and an example. */
export function KamusView() {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  const tables = useMemo(
    () =>
      KAMUS.map((t) => ({
        ...t,
        kolom: query
          ? t.kolom.filter((k) => `${t.tabel} ${k.nama} ${k.arti} ${k.nilai ?? ""}`.toLowerCase().includes(query))
          : t.kolom,
      })).filter((t) => t.kolom.length > 0),
    [query],
  );

  return (
    <div className="space-y-6">
      <div className="max-w-md">
        <label htmlFor="cari-kamus" className="mb-1.5 block text-base font-medium">Cari kolom</label>
        <input
          id="cari-kamus" type="search" className={inputClass} value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Contoh: nilai_final, validator, luas"
        />
      </div>

      {tables.length === 0 ? <p className="text-muted">Tidak ada kolom yang cocok dengan pencarian.</p> : null}

      {tables.map((t) => (
        <details key={t.tabel} open={query !== "" || undefined} className="rounded-lg border border-border bg-surface">
          <summary className="min-h-12 cursor-pointer px-4 py-3">
            <span className="text-lg font-semibold">{t.judul}</span>{" "}
            <code className="rounded bg-border/40 px-1 text-sm">{t.tabel}</code>
            <span className="ml-2 text-sm text-muted">{t.kolom.length} kolom</span>
          </summary>
          <div className="space-y-3 border-t border-border p-4">
            <p className="text-muted">{t.deskripsi}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left">
                <thead className="text-sm text-muted">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Kolom</th>
                    <th className="py-1 pr-3 font-medium">Arti</th>
                    <th className="py-1 font-medium">Nilai yang diterima</th>
                  </tr>
                </thead>
                <tbody>
                  {t.kolom.map((k) => (
                    <tr key={k.nama} className="border-t border-border align-top">
                      <td className="py-2 pr-3"><code className="text-sm">{k.nama}</code></td>
                      <td className="py-2 pr-3">
                        {k.arti}
                        {k.contoh ? <span className="block text-sm text-muted">Contoh: {k.contoh}</span> : null}
                      </td>
                      <td className="py-2 text-sm text-muted">{k.nilai ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
