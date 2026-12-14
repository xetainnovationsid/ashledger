import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { LoginShowcase } from "@/components/login-showcase";

export const metadata: Metadata = { title: "Masuk" };

export default function MasukPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-13rem)] w-full max-w-5xl items-center py-4 sm:py-6">
      <div className="grid w-full overflow-hidden rounded-3xl border border-border/75 bg-surface shadow-[var(--shadow-card)] lg:min-h-[37rem] lg:grid-cols-12">
        {/* Left pane: Brand, bold editorial headline, and compact interactive pillar switcher */}
        <div className="lg:col-span-6">
          <LoginShowcase />
        </div>

        {/* Right pane: Clean sign-in form */}
        <div className="flex flex-col justify-between border-t border-border/70 p-8 sm:p-10 lg:col-span-6 lg:border-t-0 lg:border-l lg:p-12">
          <div className="flex justify-end">
            <Link
              href="/panduan"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-background/50 px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <BookOpen className="size-3.5 text-primary" aria-hidden="true" />
              <span>Panduan petugas</span>
            </Link>
          </div>

          <div className="my-auto space-y-6 py-8">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold tracking-[-0.025em] text-foreground sm:text-[1.75rem]">
                Masuk ke ruang kerja
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                Masuk dengan akun Google atau email yang memiliki akses ke Ashledger DPKP Kota Surabaya.
              </p>
            </div>

            <LoginForm embedded />
          </div>

          <p className="text-xs leading-relaxed text-muted">
            Akun dan peran dikelola oleh System Admin DPKP Kota Surabaya.
          </p>
        </div>
      </div>
    </div>
  );
}
