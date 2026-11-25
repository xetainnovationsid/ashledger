// One-off generator for the PWA icons (run: node scripts/make-icons.mjs). Uses sharp, which Next.js already bundles.
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const out = path.resolve(import.meta.dirname, "..", "public", "icons");
mkdirSync(out, { recursive: true });

const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#2b5876"/>
  <g transform="translate(${pad} ${pad}) scale(${(512 - pad * 2) / 512})" fill="none" stroke="#ffffff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="118,408 256,104 394,408"/>
    <line x1="170" y1="316" x2="342" y2="316"/>
  </g>
</svg>`;

const jobs = [
  ["icon-192.png", 192, 0],
  ["icon-512.png", 512, 0],
  ["maskable-512.png", 512, 64], // extra safe zone for adaptive icons
  ["apple-touch-icon.png", 180, 0],
];
for (const [name, size, pad] of jobs) {
  await sharp(Buffer.from(svg(pad))).resize(size, size).png().toFile(path.join(out, name));
}
writeFileSync(path.resolve(import.meta.dirname, "..", "src", "app", "icon.svg"), svg(0));
console.log("icons written");
