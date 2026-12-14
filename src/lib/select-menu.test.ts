import { describe, expect, it } from "vitest";
import { KECAMATAN } from "./kecamatan";
import { filterOptions, moveIndex, normalize, typeAheadIndex, type MenuOption } from "./select-menu";

const opts: MenuOption[] = KECAMATAN.map((k) => ({ value: k, label: k }));

describe("normalize", () => {
  it("lowercases, trims and collapses spaces", () => {
    expect(normalize("  Dukuh   PAKIS ")).toBe("dukuh pakis");
  });
});

describe("filterOptions", () => {
  it("returns everything for an empty query", () => {
    expect(filterOptions(opts, "  ")).toHaveLength(31);
  });

  it("ranks prefix matches before word-start matches before substring matches", () => {
    const ka = filterOptions(opts, "ka").map((o) => o.label);
    expect(ka).toEqual(["Karangpilang", "Lakarsantri", "Pakal"]);
    const an = filterOptions(opts, "an").map((o) => o.label);
    expect(an[0]).toBe("Gunung Anyar");
    expect(an).toContain("Sawahan");
    expect(an.indexOf("Gunung Anyar")).toBeLessThan(an.indexOf("Sawahan"));
  });

  it("matches inside a word and ignores case", () => {
    expect(filterOptions(opts, "KROMO").map((o) => o.label)).toEqual(["Wonokromo"]);
  });

  it("returns nothing when no label matches", () => {
    expect(filterOptions(opts, "xyz")).toEqual([]);
  });
});

describe("moveIndex", () => {
  it("wraps around in both directions", () => {
    expect(moveIndex(2, 3, "ArrowDown")).toBe(0);
    expect(moveIndex(0, 3, "ArrowUp")).toBe(2);
  });

  it("starts from the first or last item when nothing is highlighted", () => {
    expect(moveIndex(-1, 3, "ArrowDown")).toBe(0);
    expect(moveIndex(-1, 3, "ArrowUp")).toBe(2);
  });

  it("jumps with Home and End and copes with an empty list", () => {
    expect(moveIndex(1, 5, "Home")).toBe(0);
    expect(moveIndex(1, 5, "End")).toBe(4);
    expect(moveIndex(0, 0, "ArrowDown")).toBe(-1);
  });
});

describe("typeAheadIndex", () => {
  it("finds the next label starting with the typed text, wrapping around", () => {
    const i = typeAheadIndex(opts, "s", opts.findIndex((o) => o.label === "Sambikerep"));
    expect(opts[i].label).toBe("Sawahan");
    const j = typeAheadIndex(opts, "a", opts.length - 1);
    expect(opts[j].label).toBe("Asemrowo");
  });

  it("returns -1 for empty or unmatched text", () => {
    expect(typeAheadIndex(opts, "", 0)).toBe(-1);
    expect(typeAheadIndex(opts, "zz", 0)).toBe(-1);
  });
});
