import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { baselineToSql, parseBaselineCsv, parseCsv, summarizeBaseline } from "./baseline";

const dataDir = path.resolve(__dirname, "../../../data");
const csvFile = readdirSync(dataDir).find((f) => f.endsWith(".csv"))!;
const csvText = readFileSync(path.join(dataDir, csvFile), "utf8");

describe("parseCsv", () => {
  it("handles quotes, escaped quotes and CRLF", () => {
    expect(parseCsv('a,"b,c",d\r\n1,"he said ""hi""",3\r\n')).toEqual([
      ["a", "b,c", "d"],
      ["1", 'he said "hi"', "3"],
    ]);
  });
});

describe("baseline CSV (data/)", () => {
  const rows = parseBaselineCsv(csvText);
  const s = summarizeBaseline(rows);

  it("parses every month Jan 2025 - Oct 2026", () => {
    expect(rows).toHaveLength(22);
    expect(s.periodeAwal).toBe("JANUARI 2025");
    expect(s.periodeAkhir).toBe("OKTOBER 2026");
  });

  it("recomputes the headline figures from the file", () => {
    expect(s.totalKejadian).toBe(602);
    expect(s.totalTaksiran).toBe(38_858_000_000);
    expect(Math.round(s.persenNonBangunan)).toBe(51);
    expect(Math.round(s.persenDalamPenyelidikan)).toBe(56);
  });

  it("has consistent object and cause totals", () => {
    const penyebab = Object.values(s.perPenyebab).reduce((a, b) => a + b, 0);
    expect(penyebab).toBe(s.totalKejadian);
  });

  it("rejects malformed input", () => {
    expect(() => parseBaselineCsv("")).toThrow();
    expect(() => parseBaselineCsv("periode,tahun\nJANUARI,2025")).toThrow(/Missing CSV column/);
    const bad = csvText.replace("JANUARI", "JANUARY");
    expect(() => parseBaselineCsv(bad)).toThrow(/Unknown month/);
  });

  it("generates SQL with one tuple per month", () => {
    const sql = baselineToSql(rows);
    expect(sql).toContain("insert into statistik_bulanan");
    expect(sql.match(/^\s+\(\d{4}, /gm)).toHaveLength(22);
    expect(sql).toContain("on conflict (tahun, bulan) do update");
  });
});
