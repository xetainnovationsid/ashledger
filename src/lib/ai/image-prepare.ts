import sharp from "sharp";

export const AI_IMAGE_MAX_SIDE = 1300;

/**
 * Prepares a photo for the AI provider. Order matters: orientation is read from EXIF and applied FIRST,
 * then the image is shrunk and re-encoded, which drops all metadata (EXIF, GPS) so none of it leaves the server.
 * Server-only (uses sharp).
 */
export async function prepareForAi(bytes: Uint8Array): Promise<string> {
  const out = await sharp(bytes)
    .rotate() // applies EXIF orientation, then clears the tag
    .resize({ width: AI_IMAGE_MAX_SIDE, height: AI_IMAGE_MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 }) // sharp keeps no metadata unless asked to
    .toBuffer();
  return out.toString("base64");
}
