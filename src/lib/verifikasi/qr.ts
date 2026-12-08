/** Renders a verification URL as a PNG data URL. `qrcode` is loaded on demand to keep it out of the main bundle. */
export async function buatQrDataUrl(url: string): Promise<string> {
  if (url.trim() === "") throw new Error("URL untuk QR tidak boleh kosong.");
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 320 });
}