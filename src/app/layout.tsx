import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Bootstrap } from "@/components/bootstrap";
import { AppShell } from "@/components/app-shell";
import { MotionProvider } from "@/components/motion";
import { OfflineBanner, PwaRegister } from "@/components/pwa";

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
          <AppShell>{children}</AppShell>
        </MotionProvider>
      </body>
    </html>
  );
}



