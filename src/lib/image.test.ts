import { describe, expect, it } from "vitest";
import { targetSize } from "./image";

describe("targetSize", () => {
  it("scales the longest side down and keeps the aspect ratio", () => {
    expect(targetSize(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 });
    expect(targetSize(3000, 4000, 1280)).toEqual({ width: 960, height: 1280 });
  });
  it("never enlarges small images", () => {
    expect(targetSize(800, 600, 1280)).toEqual({ width: 800, height: 600 });
  });
});
