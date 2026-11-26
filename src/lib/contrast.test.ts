import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
const root = css.slice(css.indexOf(":root"), css.indexOf("}", css.indexOf(":root")));
const token = (name: string) => {
  const line = root.split("\n").find((l) => l.trim().startsWith(`--${name}:`));
  const hex = line?.match(/#[0-9a-fA-F]{6}/)?.[0];
  if (!hex) throw new Error(`Token --${name} not found in globals.css`);
  return hex;
};

describe("colour contrast (WCAG AA)", () => {
  it("computes known ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#ffffff")).toBeLessThan(4.5);
  });

  const text: [string, string, string][] = [
    ["foreground", "background", "body text"],
    ["foreground", "surface", "text on cards"],
    ["muted", "background", "secondary text on page"],
    ["muted", "surface", "secondary text on cards"],
    ["primary", "background", "links on page"],
    ["primary", "surface", "links on cards"],
    ["primary-foreground", "primary", "button label"],
    ["notice-fg", "notice-bg", "notice text"],
  ];
  for (const [fg, bg, label] of text) {
    it(`${label} meets 4.5:1`, () => {
      expect(contrastRatio(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("chart colours stand out from the card background (3:1 for graphics)", () => {
    for (const c of ["#2b5876", "#b08a3e"]) expect(contrastRatio(c, token("surface"))).toBeGreaterThanOrEqual(3);
  });

  it("the two chart series differ from each other", () => {
    expect(contrastRatio("#2b5876", "#b08a3e")).toBeGreaterThanOrEqual(1.5);
  });
});
