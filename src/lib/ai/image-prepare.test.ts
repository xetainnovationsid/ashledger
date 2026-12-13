import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { AI_IMAGE_MAX_SIDE, prepareForAi } from "./image-prepare";

/** A landscape 120x60 image that claims EXIF orientation 6 (should be shown rotated to portrait 60x120), with GPS-like EXIF. */
async function exifPhoto(width = 120, height = 60) {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 80, b: 40 } } })
    .withExif({ IFD0: { Make: "TestCam" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
}

describe("prepareForAi", () => {
  it("applies the EXIF orientation before anything else", async () => {
    const out = Buffer.from(await prepareForAi(await exifPhoto()), "base64");
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([60, 120]);
  });

  it("strips EXIF so camera data and location never leave the server", async () => {
    const input = await exifPhoto();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const meta = await sharp(Buffer.from(await prepareForAi(input), "base64")).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });

  it("shrinks large photos to the maximum side and never enlarges small ones", async () => {
    const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#888" } }).jpeg().toBuffer();
    const bigMeta = await sharp(Buffer.from(await prepareForAi(big), "base64")).metadata();
    expect(Math.max(bigMeta.width!, bigMeta.height!)).toBe(AI_IMAGE_MAX_SIDE);
    const small = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#888" } }).jpeg().toBuffer();
    const smallMeta = await sharp(Buffer.from(await prepareForAi(small), "base64")).metadata();
    expect([smallMeta.width, smallMeta.height]).toEqual([200, 100]);
  });

  it("rejects something that is not an image", async () => {
    await expect(prepareForAi(new Uint8Array([1, 2, 3]))).rejects.toThrow();
  });
});
