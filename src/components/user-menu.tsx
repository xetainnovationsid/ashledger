"use client";

import { LogOut, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LEDGER_EASE } from "@/components/motion";
import { SyncStatus } from "@/components/sync-status";
import { Button, buttonClass, cn } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/auth/permissions";
import { clearSession, useSession } from "@/lib/auth/session";

function NavItem({
  href,
  active,
  desktop = false,
  onNavigate,
  children,
}: {
  href: string;
  active: boolean;
  desktop?: boolean;
  onNavigate?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center rounded-[3px] font-medium transition-colors",
        desktop
          ? "whitespace-nowrap px-3 py-2 text-sm"
          : "min-h-12 justify-between px-3.5 py-2.5 text-base",
        active ? "text-primary" : "text-muted hover:text-foreground",
        !desktop && (active ? "bg-primary/10" : "hover:bg-background"),
      )}
    >
      {desktop ? (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-3 bottom-0 h-[2px] bg-primary transition-opacity duration-150",
            active ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
      <span>{children}</span>
      {!desktop && active ? <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" /> : null}
    </Link>
  );
}

function NavLinks({
  pathname,
  desktop = false,
  onNavigate,
}: {
  pathname: string;
  desktop?: boolean;
  onNavigate?: () => void;
}) {
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <>
      <NavItem href="/kondisi-saat-ini" active={isActive("/kondisi-saat-ini")} desktop={desktop} onNavigate={onNavigate}>Kondisi Saat Ini</NavItem>
      <NavItem href="/metodologi" active={isActive("/metodologi")} desktop={desktop} onNavigate={onNavigate}>Metodologi</NavItem>
      <NavItem href="/panduan" active={isActive("/panduan")} desktop={desktop} onNavigate={onNavigate}>Panduan</NavItem>
      <NavItem href="/kamus-data" active={isActive("/kamus-data")} desktop={desktop} onNavigate={onNavigate}>Kamus Data</NavItem>
    </>
  );
}

/**
 * Responsive navigation: clean horizontal bar with shared-layout indicator on desktop,
 * and a full-width smooth slide-down drawer on mobile with comfortable 48px touch targets.
 */
export function UserMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const mobileOpen = openPath === pathname;
  const { session, ready } = useSession();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const close = () => setOpenPath(null);
  const toggle = () => setOpenPath((prev) => (prev === pathname ? null : pathname));

  return (
    <>
      {/* Desktop navigation */}
      <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
        <NavLinks pathname={pathname} desktop />
        {ready && session ? (
          <div className="ml-2 flex shrink-0 items-center gap-2.5 border-l border-border pl-3">
            <SyncStatus />
            <span className="shrink-0 whitespace-nowrap text-sm leading-tight">
              <span className="font-medium text-foreground">{session.nama}</span>
              <span className="block text-xs text-muted">
                {ROLE_LABEL[session.role]}{session.demo ? " · demo" : ""}
              </span>
            </span>
            <Button
              variant="ghost"
              className="min-h-10 shrink-0 whitespace-nowrap px-2.5 text-sm text-muted hover:text-foreground"
              onClick={() => {
                clearSession();
                router.push("/masuk");
              }}
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>Keluar</span>
            </Button>
          </div>
        ) : ready ? (
          <Link
            href="/masuk"
            className={cn(
              "ml-2 inline-flex min-h-10 items-center rounded-[3px] px-4 text-sm font-semibold transition-colors",
              pathname === "/masuk"
                ? "bg-primary text-primary-foreground"
                : "bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            Masuk
          </Link>
        ) : null}
      </nav>

      {/* Mobile & tablet trigger button */}
      <div className="flex items-center gap-2 lg:hidden">
        {ready && !session ? (
          <Link href="/masuk" className={buttonClass("primary", "sm")}>
            Masuk
          </Link>
        ) : null}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-sheet"
          aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          className="inline-flex size-11 items-center justify-center rounded-[3px] border border-border bg-surface text-foreground transition-colors hover:bg-background"
        >
          {mobileOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>

      {/* Mobile full-width animated drawer */}
      <AnimatePresence>
        {mobileOpen ? (
          <>
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={close}
              className="fixed inset-x-0 top-16 bottom-0 z-30 bg-foreground/20 backdrop-blur-[2px] lg:hidden"
            />
            <motion.nav
              id="mobile-nav-sheet"
              aria-label="Navigasi utama"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: LEDGER_EASE }}
              className="fixed inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-surface px-4 pt-3 pb-5 shadow-xl lg:hidden"
            >
              <div className="mx-auto max-w-[90rem] space-y-1">
                <NavLinks pathname={pathname} onNavigate={close} />
                {ready && session ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
                    <div className="flex items-center gap-2.5">
                      <SyncStatus />
                      <span className="text-sm leading-tight">
                        <span className="font-medium text-foreground">{session.nama}</span>
                        <span className="block text-xs text-muted">
                          {ROLE_LABEL[session.role]}{session.demo ? " · demo" : ""}
                        </span>
                      </span>
                    </div>
                    <Button
                      variant="secondary"
                      className="min-h-11 px-4 text-sm"
                      onClick={() => {
                        close();
                        clearSession();
                        router.push("/masuk");
                      }}
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      <span>Keluar</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            </motion.nav>
          </>
        ) : null}
      </AnimatePresence>
    </>
  );
}



