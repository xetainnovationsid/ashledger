/** The in-app data dictionary must describe exactly the columns the migrations create. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { KAMUS } from "../../src/lib/content/kamus";

const root = path.resolve(import.meta.dirname, "..");
let columns: Map<string, Set<string>>;

beforeAll(async () => {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb not null default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  `);
  for (const f of readdirSync(path.join(root, "migrations")).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(root, "migrations", f), "utf8"));
  }
  const { rows } = await db.query<{ table_name: string; column_name: string }>(
    `select table_name, column_name from information_schema.columns where table_schema = 'public'`,
  );
  columns = new Map();
  for (const r of rows) {
    if (!columns.has(r.table_name)) columns.set(r.table_name, new Set());
    columns.get(r.table_name)!.add(r.column_name);
  }
});

describe("data dictionary", () => {
  it("covers every table in the schema", () => {
    expect([...columns.keys()].sort()).toEqual(KAMUS.map((t) => t.tabel).sort());
  });

  it("describes every column exactly once, with no stale entries", () => {
    for (const t of KAMUS) {
      const documented = t.kolom.map((k) => k.nama);
      expect(new Set(documented).size, `${t.tabel} has duplicate entries`).toBe(documented.length);
      expect([...documented].sort(), `columns of ${t.tabel}`).toEqual([...(columns.get(t.tabel) ?? [])].sort());
    }
  });

  it("gives every column a meaning in plain language", () => {
    for (const t of KAMUS) {
      expect(t.deskripsi.length).toBeGreaterThan(10);
      for (const k of t.kolom) expect(k.arti.trim().length, `${t.tabel}.${k.nama}`).toBeGreaterThan(5);
    }
  });
});
