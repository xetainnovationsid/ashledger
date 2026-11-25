import { describe, expect, it } from "vitest";
import { diffFields, diffKejadian, mergeDiff } from "./audit";

describe("diffFields", () => {
  it("lists only changed fields, old and new", () => {
    expect(diffFields({ a: 1, b: "x", c: [1] }, { a: 2, b: "x", c: [1] })).toEqual({ lama: { a: 1 }, baru: { a: 2 } });
  });
  it("ignores volatile fields and reports no change as null", () => {
    expect(diffFields({ a: 1, updatedAt: "t1" }, { a: 1, updatedAt: "t2" }, ["updatedAt"])).toBeNull();
  });
  it("treats undefined and null as the same, and records creation", () => {
    expect(diffFields({ a: undefined }, { a: null })).toBeNull();
    expect(diffFields(null, { a: 1 })).toEqual({ lama: { a: null }, baru: { a: 1 } });
  });
  it("compares nested values by content", () => {
    expect(diffFields({ k: { x: 1 } }, { k: { x: 2 } })?.baru).toEqual({ k: { x: 2 } });
  });
});

describe("diffKejadian", () => {
  const base = { status: "draft", alamat: "A", komponen: [{ id: "c1", luasM2: 10, tingkat: null }] };

  it("flattens component changes", () => {
    const d = diffKejadian(base, { ...base, komponen: [{ id: "c1", luasM2: 12, tingkat: null }] });
    expect(d).toEqual({ lama: { "komponen[c1].luasM2": 10 }, baru: { "komponen[c1].luasM2": 12 } });
  });
  it("records added and removed components", () => {
    const added = diffKejadian(base, { ...base, komponen: [...base.komponen, { id: "c2", luasM2: 1, tingkat: null }] });
    expect(Object.keys(added!.baru)).toEqual(["komponen[c2]"]);
    expect(added!.lama["komponen[c2]"]).toBeNull();
    const removed = diffKejadian(base, { ...base, komponen: [] });
    expect(removed!.baru["komponen[c1]"]).toBeNull();
  });
  it("combines incident and component changes and ignores listed keys", () => {
    const d = diffKejadian(base, { ...base, alamat: "B", status: "diajukan" }, ["status"]);
    expect(d).toEqual({ lama: { alamat: "A" }, baru: { alamat: "B" } });
  });
  it("handles a brand new record", () => {
    expect(diffKejadian(null, base)?.baru.alamat).toBe("A");
    expect(diffKejadian(base, base)).toBeNull();
  });
});

describe("mergeDiff", () => {
  it("keeps the earliest old value and the latest new value", () => {
    const m = mergeDiff({ lama: { a: 1 }, baru: { a: 2 } }, { lama: { a: 2, b: "x" }, baru: { a: 3, b: "y" } });
    expect(m).toEqual({ lama: { a: 1, b: "x" }, baru: { a: 3, b: "y" } });
  });
  it("drops a field that returned to its original value, and yields null if nothing remains", () => {
    expect(mergeDiff({ lama: { a: 1 }, baru: { a: 2 } }, { lama: { a: 2 }, baru: { a: 1 } })).toBeNull();
  });
});
