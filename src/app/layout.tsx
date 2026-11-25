import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Bootstrap } from "@/components/bootstrap";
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

export const viewport: Viewport = { themeColor: "#2b5876", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Bootstrap />
        <PwaRegister />
        <OfflineBanner />
        <header className="border-b border-border bg-surface">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="text-lg font-semibold tracking-tight text-primary">
              Ashledger
            </Link>
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-border px-4 py-6 text-center text-sm text-muted">
          Assessing loss with accuracy and care.
        </footer>
      </body>
    </html>
  );
}
