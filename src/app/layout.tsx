import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Bootstrap } from "@/components/bootstrap";
import { MotionProvider, ScrollProgress } from "@/components/motion";
import { OfflineBanner, PwaRegister } from "@/components/pwa";
import { UserMenu } from "@/components/user-menu";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Ashledger", template: "%s · Ashledger" },
  applicationName: "Ashledger",
  appleWebApp: { capable: true, title: "Ashledger", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  description: "Assessing loss with accuracy and care. Penilaian dampak kebakaran yang terstandar dan dapat dipertanggungjawabkan.",
};

export const viewport: Viewport = { themeColor: "#091b54", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} min-h-full antialiased`}>
      <body className="relative isolate min-h-screen flex flex-col">
        <div aria-hidden="true" className="bg-page-grid pointer-events-none absolute inset-0 -z-10" />
        <MotionProvider>
          <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium">
            Lompat ke konten
          </a>
          <Bootstrap />
          <PwaRegister />
          <OfflineBanner />
          <header className="sticky top-0 z-40 border-b border-border bg-background/92 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
              <Link href="/" className="group inline-flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex size-8 items-center justify-center bg-[#facc15] text-[#071440] transition-colors duration-150 group-hover:bg-[#fde047]"
                >
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5.5,19 12,5 18.5,19" />
                    <line x1="8" y1="14.5" x2="16" y2="14.5" />
                  </svg>
                </span>
                <span className="text-lg font-semibold tracking-[-0.025em] text-foreground">Ashledger</span>
              </Link>
              <UserMenu />
            </div>
            <ScrollProgress />
          </header>
          <main id="isi" className="mx-auto w-full max-w-[90rem] flex-1 px-5 py-8 sm:px-8 sm:py-12 lg:px-10">{children}</main>
          <footer className="border-t border-border bg-[#071440] px-5 py-10 text-sm text-muted sm:px-8 lg:px-10">
            <div className="mx-auto flex max-w-[90rem] flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-base font-semibold tracking-[-0.015em] text-foreground">Ashledger · DPKP Kota Surabaya</p>
                <p className="text-xs text-muted sm:text-sm">Assessing loss with accuracy and care.</p>
              </div>
              <nav aria-label="Informasi" className="flex flex-wrap gap-x-7 gap-y-2 text-sm sm:text-base">
                <Link href="/metodologi" className="transition-colors hover:text-[#fde047]">Metodologi</Link>
                <Link href="/panduan" className="transition-colors hover:text-[#fde047]">Panduan petugas</Link>
                <Link href="/kamus-data" className="transition-colors hover:text-[#fde047]">Kamus data</Link>
                <Link href="/kondisi-saat-ini" className="transition-colors hover:text-[#fde047]">Kondisi saat ini</Link>
              </nav>
            </div>
          </footer>
        </MotionProvider>
      </body>
    </html>
  );
}



