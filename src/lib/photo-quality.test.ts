import { describe, expect, it } from "vitest";
import { analyzeGray, grayFromRgba, qualityHints } from "./photo-quality";

const W = 64;
const H = 64;
const make = (f: (x: number, y: number) => number) => {
  const a = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = f(x, y);
  return a;
};
/** Repeated box blur, the way an out-of-focus photo loses detail. */
function blur(src: Uint8ClampedArray, passes: number): Uint8ClampedArray {
  let cur = src;
  for (let p = 0; p < passes; p++) {
    const next = new Uint8ClampedArray(cur.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let s = 0;
        let c = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && xx < W && yy >= 0 && yy < H) { s += cur[yy * W + xx]; c++; }
        }
        next[y * W + x] = s / c;
      }
    }
    cur = next;
  }
  return cur;
}
// A busy, mid-brightness scene: fine checkerboard between two grays.
const sharp = make((x, y) => ((x + y) % 2 === 0 ? 70 : 190));

describe("analyzeGray", () => {
  it("passes a sharp, well-lit image without any finding", () => {
    const q = analyzeGray(sharp, W, H)!;
    expect(q).toMatchObject({ tooDark: false, tooBright: false, blurry: false });
    expect(q.sharpness).toBeGreaterThan(1000);
    expect(qualityHints(q)).toEqual([]);
  });

  it("flags the same scene as soft once it is blurred", () => {
    const q = analyzeGray(blur(sharp, 3), W, H)!;
    expect(q.blurry).toBe(true);
    expect(qualityHints(q)).toEqual([expect.stringContaining("kurang tajam")]);
  });

  it("flags a dark frame and a washed-out frame, and does not call them blurry on top of it", () => {
    const dark = analyzeGray(make(() => 12), W, H)!;
    expect(dark).toMatchObject({ tooDark: true, tooBright: false, blurry: false });
    const bright = analyzeGray(make(() => 248), W, H)!;
    expect(bright).toMatchObject({ tooDark: false, tooBright: true, blurry: false });
    expect(qualityHints(dark)).toEqual([expect.stringContaining("gelap")]);
    expect(qualityHints(bright)).toEqual([expect.stringContaining("terlalu terang")]);
  });

  it("calls a flat mid-gray frame soft, since nothing in it has edges", () => {
    expect(analyzeGray(make(() => 128), W, H)!.blurry).toBe(true);
  });

  it("reports the brightness and sharpness it measured", () => {
    const q = analyzeGray(make(() => 100), W, H)!;
    expect(q.meanBrightness).toBe(100);
    expect(q.sharpness).toBe(0);
  });

  it("makes no judgement on an image too small or too short to measure", () => {
    expect(analyzeGray(new Uint8ClampedArray(16), 4, 4)).toBeNull();
    expect(analyzeGray(new Uint8ClampedArray(10), W, H)).toBeNull();
    expect(qualityHints(null)).toEqual([]);
  });
});

describe("grayFromRgba", () => {
  it("converts RGBA to brightness with luma weights, ignoring alpha", () => {
    const g = grayFromRgba([255, 0, 0, 255, 0, 255, 0, 0, 0, 0, 255, 10, 255, 255, 255, 255], 4, 1);
    expect(Array.from(g)).toEqual([76, 150, 29, 255]);
  });
});
