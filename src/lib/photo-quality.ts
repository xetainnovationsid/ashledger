/**
 * Quick on-device check of a photo's quality, so the officer can retake it while still at the scene.
 *
 * It looks at three simple things: brightness, glare, and sharpness (variance of the Laplacian, a standard blur
 * measure). The thresholds are rough rules of thumb, NOT validated on real DPKP photos, and a plain scorched wall
 * has little texture by nature and can look "soft". So the result is only ever a gentle hint: it never blocks a
 * photo and never rejects one. Pure: no network, no canvas, no DB.
 */

/** Width the photo is reduced to before analysis; thresholds below assume this size. */
export const ANALYSIS_SIZE = 320;

export const DARK_BELOW = 45; // mean brightness on a 0-255 scale
export const BRIGHT_ABOVE = 225;
export const BLURRY_BELOW = 30; // variance of the Laplacian at ANALYSIS_SIZE

export interface PhotoQuality {
  tooDark: boolean;
  tooBright: boolean;
  blurry: boolean;
  meanBrightness: number;
  sharpness: number;
}

/** 0-255 brightness per pixel from RGBA data (Rec. 601 weights). */
export function grayFromRgba(rgba: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height);
  for (let i = 0; i < out.length; i++) {
    out[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  }
  return out;
}

/** Null when the image is too small to judge. */
export function analyzeGray(gray: ArrayLike<number>, width: number, height: number): PhotoQuality | null {
  if (width < 8 || height < 8 || gray.length < width * height) return null;
  let sum = 0;
  for (let i = 0; i < width * height; i++) sum += gray[i];
  const mean = sum / (width * height);

  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      lapSum += lap;
      lapSq += lap * lap;
      n++;
    }
  }
  const sharpness = lapSq / n - (lapSum / n) ** 2;
  return {
    tooDark: mean < DARK_BELOW,
    tooBright: mean > BRIGHT_ABOVE,
    // In a very dark or washed-out frame low contrast says nothing about focus, so blur is not reported there.
    blurry: mean >= DARK_BELOW && mean <= BRIGHT_ABOVE && sharpness < BLURRY_BELOW,
    meanBrightness: Math.round(mean),
    sharpness: Math.round(sharpness * 10) / 10,
  };
}

/** Neutral hints for the officer, one per finding. Empty when nothing stands out. */
export function qualityHints(q: PhotoQuality | null): string[] {
  if (!q) return [];
  const hints: string[] = [];
  if (q.tooDark) hints.push("tampak gelap. Bila memungkinkan, ambil ulang dengan cahaya lebih baik atau senter");
  if (q.tooBright) hints.push("tampak terlalu terang atau silau. Coba ambil dari sudut lain");
  if (q.blurry) hints.push("tampak kurang tajam. Bila memungkinkan, ambil ulang dengan ponsel ditahan stabil");
  return hints;
}
