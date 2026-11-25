import { describe, expect, it } from "vitest";
import { isAllowedNumberText, parseNumberText } from "./number-text";

describe("number text", () => {
  it("accepts negative coordinates only when allowed", () => {
    expect(isAllowedNumberText("-7.2655", { allowNegative: true })).toBe(true);
    expect(isAllowedNumberText("-", { allowNegative: true })).toBe(true);
    expect(isAllowedNumberText("-7.2655")).toBe(false);
  });
  it("accepts comma decimals and partial entries", () => {
    expect(isAllowedNumberText("12,")).toBe(true);
    expect(isAllowedNumberText("12,5")).toBe(true);
    expect(isAllowedNumberText("1.2.3")).toBe(false);
    expect(isAllowedNumberText("abc")).toBe(false);
  });
  it("rejects decimals for integer fields", () => {
    expect(isAllowedNumberText("12", { integer: true })).toBe(true);
    expect(isAllowedNumberText("12.5", { integer: true })).toBe(false);
  });
  it("parses text to numbers", () => {
    expect(parseNumberText("-7,25")).toBe(-7.25);
    expect(parseNumberText("")).toBeNull();
    expect(parseNumberText("-")).toBeNull();
    expect(parseNumberText(".")).toBeNull();
  });
});
