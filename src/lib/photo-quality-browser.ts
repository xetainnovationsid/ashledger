import { targetSize } from "./image";
import { analyzeGray, ANALYSIS_SIZE, grayFromRgba, type PhotoQuality } from "./photo-quality";

/**
 * Measures a stored photo in the browser. Any failure gives null ("no hint"): a quality check must never get in
 * the way of saving a photo.
 */
export async function measurePhoto(blob: Blob): Promise<PhotoQuality | null> {
  try {
    const bitmap = await createImageBitmap(blob);
    const { width, height } = targetSize(bitmap.width, bitmap.height, ANALYSIS_SIZE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const { data } = ctx.getImageData(0, 0, width, height);
    return analyzeGray(grayFromRgba(data, width, height), width, height);
  } catch {
    return null;
  }
}
