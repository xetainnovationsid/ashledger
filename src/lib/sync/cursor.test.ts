import { describe, expect, it } from "vitest";
import { cursorStorageKey, PULL_OVERLAP_MS, pullFloor } from "./cursor";

describe("pullFloor", () => {
  it("does a full pull when there is no cursor", () => {
    expect(pullFloor(null)).toBeNull();
  });

  it("re-reads an overlap window before the cursor so late-committed rows are not skipped", () => {
    const cursor = "2026-12-10T10:00:00.000Z";
    expect(pullFloor(cursor)).toBe(new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString());
    expect(pullFloor(cursor, 60_000)).toBe("2026-12-10T09:59:00.000Z");
  });

  it("falls back to a full pull when the stored cursor is not a date", () => {
    expect(pullFloor("rusak")).toBeNull();
  });

  it("accepts Postgres microsecond timestamps", () => {
    expect(pullFloor("2026-12-10T10:00:00.123456+00:00", 0)).toBe("2026-12-10T10:00:00.123Z");
  });
});

describe("cursorStorageKey", () => {
  it("is separate per user and per role, so a role change starts a full pull", () => {
    const a = cursorStorageKey("k", "u1", "petugas");
    expect(cursorStorageKey("k", "u1", "validator")).not.toBe(a);
    expect(cursorStorageKey("k", "u2", "petugas")).not.toBe(a);
    expect(cursorStorageKey("k", "u1", "petugas")).toBe(a);
  });
});
