import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");

/** Body of the first rule that starts at `marker`. */
function block(marker: string): string {
  const start = css.indexOf(marker);
  if (start < 0) throw new Error(`"${marker}" not found in globals.css`);
  const open = css.indexOf("{", start);
  return css.slice(open, css.indexOf("}", open));
}

const appearances: Record<string, string> = {
  light: block(":root {"),
  dark: "",
  "public (forced dark)": block('[data-theme="dark"] {'),
};

// The dark media block nests one level deeper; take everything up to the inner closing brace.
{
  const m = css.indexOf("@media (prefers-color-scheme: dark) {");
  const inner = css.indexOf("{", css.indexOf(":root", m));
  appearances.dark = css.slice(inner, css.indexOf("}", inner));
}

const tokenIn = (scope: string, name: string) => {
  const line = appearances[scope].split("\n").find((l) => l.trim().startsWith(`--${name}:`));
  const hex = line?.match(/#[0-9a-fA-F]{6}/)?.[0];
  if (!hex) throw new Error(`Token --${name} not found in the ${scope} appearance`);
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
    ["success-fg", "success-bg", "success text"],
    ["danger", "danger-bg", "destructive text"],
    ["danger", "surface", "destructive text on cards"],
  ];

  for (const scope of Object.keys(appearances)) {
    describe(scope, () => {
      for (const [fg, bg, label] of text) {
        it(`${label} meets 4.5:1`, () => {
          expect(contrastRatio(tokenIn(scope, fg), tokenIn(scope, bg))).toBeGreaterThanOrEqual(4.5);
        });
      }

      it("chart colours stand out from the card background (3:1 for graphics)", () => {
        for (const c of ["primary", "accent-gold"]) {
          expect(contrastRatio(tokenIn(scope, c), tokenIn(scope, "surface"))).toBeGreaterThanOrEqual(3);
        }
      });

      it("the two chart series differ from each other", () => {
        expect(contrastRatio(tokenIn(scope, "primary"), tokenIn(scope, "accent-gold"))).toBeGreaterThanOrEqual(1.5);
      });
    });
  }

  it("destructive button label is readable on the danger fill in every appearance", () => {
    for (const scope of Object.keys(appearances)) {
      expect(contrastRatio(tokenIn(scope, "danger-foreground"), tokenIn(scope, "danger"))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
