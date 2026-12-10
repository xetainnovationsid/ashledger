import { describe, expect, it } from "vitest";
import { daysInMonth, formatIsoId, formatTime, monthGrid, parseIso, parseTime, shiftMonth, todayIso, toIso } from "./calendar";

describe("parseIso / toIso", () => {
  it("round-trips a valid date", () => {
    const p = parseIso("2026-12-10");
    expect(p).toEqual({ y: 2026, m: 12, d: 10 });
    expect(toIso(p!)).toBe("2026-12-10");
  });
  it("rejects impossible dates and bad formats", () => {
    expect(parseIso("2026-02-30")).toBeNull();
    expect(parseIso("2026-13-01")).toBeNull();
    expect(parseIso("10/12/2026")).toBeNull();
    expect(parseIso("")).toBeNull();
    expect(parseIso(null)).toBeNull();
  });
});

describe("daysInMonth", () => {
  it("handles leap years", () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
});

describe("monthGrid", () => {
  it("has 42 cells starting on a Monday", () => {
    const grid = monthGrid(2026, 12); // 1 Dec 2026 is a Tuesday
    expect(grid).toHaveLength(42);
    expect(grid[0].iso).toBe("2026-11-30");
    expect(grid[0].inMonth).toBe(false);
    expect(grid[1].iso).toBe("2026-12-01");
    expect(grid[1].inMonth).toBe(true);
  });
  it("marks exactly the month's days as in-month", () => {
    expect(monthGrid(2026, 2).filter((c) => c.inMonth)).toHaveLength(28);
  });
  it("puts the 1st in the first column when the month starts on Monday", () => {
    expect(monthGrid(2026, 6)[0].iso).toBe("2026-06-01"); // 1 Jun 2026 is a Monday
  });
});

describe("shiftMonth", () => {
  it("rolls over year boundaries", () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ y: 2027, m: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ y: 2025, m: 12 });
    expect(shiftMonth(2026, 5, 0)).toEqual({ y: 2026, m: 5 });
  });
});

describe("formatting", () => {
  it("formats dates in Indonesian", () => {
    expect(formatIsoId("2026-12-10")).toBe("10 Desember 2026");
    expect(formatIsoId("")).toBe("");
  });
  it("parses and formats times", () => {
    expect(parseTime("07:05")).toEqual({ h: 7, min: 5 });
    expect(parseTime("24:00")).toBeNull();
    expect(formatTime(7, 5)).toBe("07:05");
  });
  it("builds today's ISO date from a local date", () => {
    expect(todayIso(new Date(2026, 11, 10, 15, 0))).toBe("2026-12-10");
  });
});
