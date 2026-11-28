import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ashledger",
    short_name: "Ashledger",
    description: "Assessing loss with accuracy and care. Penilaian dampak kebakaran untuk DPKP Kota Surabaya.",
    lang: "id",
    start_url: "/kejadian",
    scope: "/",
    display: "standalone",
    background_color: "#091b54",
    theme_color: "#091b54",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
