/** Writes docs/kamus-data.md from the in-app dictionary so the two never drift (npm run docs:kamus). */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { KAMUS } from "../src/lib/content/kamus.ts";

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

const out = [
  "# Kamus data",
  "",
  "Dihasilkan dari `src/lib/content/kamus.ts` (`npm run docs:kamus`); tampilan yang dapat dicari ada di halaman **Kamus data** pada aplikasi.",
  "Sumber kebenaran skema: `supabase/migrations/`. Uang = rupiah bulat (`bigint`). Rasio = basis poin (10000 = 100%).",
  "Sebuah tes memastikan setiap kolom di database tercatat di kamus ini.",
  "",
];
for (const t of KAMUS) {
  out.push(`## ${t.judul} (\`${t.tabel}\`)`, "", t.deskripsi, "", "| Kolom | Arti | Nilai yang diterima | Contoh |", "|---|---|---|---|");
  for (const k of t.kolom) out.push(`| \`${k.nama}\` | ${cell(k.arti)} | ${cell(k.nilai ?? "-")} | ${cell(k.contoh ?? "")} |`);
  out.push("");
}
const file = path.resolve(import.meta.dirname, "..", "docs", "kamus-data.md");
writeFileSync(file, out.join("\n"));
console.log(`Wrote ${path.relative(process.cwd(), file)} (${KAMUS.reduce((n, t) => n + t.kolom.length, 0)} columns)`);
