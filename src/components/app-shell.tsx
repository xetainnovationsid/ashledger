"use client";

import {
  Activity,
  BarChart3,
  CheckSquare,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  History,
  LayoutGrid,
  ListFilter,
  LogOut,
  Menu,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LEDGER_EASE, ScrollProgress } from "@/components/motion";
import { NotificationBell } from "@/components/notification-bell";
import { SyncStatus } from "@/components/sync-status";
import { UserAvatar } from "@/components/user-avatar";
import { UserMenu } from "@/components/user-menu";
import { cn } from "@/components/ui";
import { can, ROLE_LABEL, type Action } from "@/lib/auth/permissions";
import { clearSession, useSession } from "@/lib/auth/session";
import { useMyAvatar } from "@/lib/db/profil";

interface NavEntry {
  href: string;
  label: string;
  icon: LucideIcon;
  /** When set, the entry is shown only to roles allowed to perform this action. */
  action?: Action;
}

const WORKSPACE_NAV: NavEntry[] = [
  { href: "/dashboard", label: "Rekap", icon: BarChart3, action: "dashboard.lihat" },
  { href: "/kejadian", label: "Kejadian", icon: LayoutGrid },
  { href: "/validasi", label: "Validasi", icon: CheckSquare, action: "validasi.tinjau" },
  { href: "/kualitas-data", label: "Kualitas data", icon: ListFilter, action: "dashboard.lihat" },
  { href: "/audit", label: "Riwayat", icon: History, action: "audit.lihat" },
  { href: "/admin/referensi", label: "Referensi", icon: FileText, action: "referensi.ubah" },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users, action: "pengguna.kelola" },
  { href: "/kondisi-saat-ini", label: "Kondisi Saat Ini", icon: Activity },
];

const GUIDE_NAV: { href: string; label: string }[] = [
  { href: "/metodologi", label: "Metodologi" },
  { href: "/panduan", label: "Panduan petugas" },
  { href: "/kamus-data", label: "Kamus data" },
];

/** Pages that keep the public header/footer even when someone is signed in. */
const PUBLIC_PATHS = ["/", "/masuk", "/verifikasi", "/offline", "/auth"];

const isPublicPath = (pathname: string) =>
  PUBLIC_PATHS.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)));

const matches = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function pageTitle(pathname: string): string {
  const all = [...WORKSPACE_NAV, ...GUIDE_NAV, { href: "/profil", label: "Profil saya" }];
  const hit = all.filter((e) => matches(pathname, e.href)).sort((a, b) => b.href.length - a.href.length)[0];
  return hit?.label ?? "Ashledger";
}

const COLLAPSE_KEY = "ashledger.sidebar.collapsed";

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-3" aria-label="Ashledger, ke beranda">
      <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#facc15] text-[#071440]">
        <Image src="/logo-mark.png" alt="" width={26} height={26} className="size-6.5 object-contain" priority />
      </span>
      {compact ? null : <span className="text-lg font-semibold tracking-[-0.025em] text-foreground">Ashledger</span>}
    </Link>
  );
}

function SidebarLink({
  href,
  active,
  icon: Icon,
  collapsed,
  onNavigate,
  children,
}: {
  href: string;
  active: boolean;
  icon?: LucideIcon;
  collapsed?: boolean;
  onNavigate?: () => void;
  children: string;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? children : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] transition-colors active:scale-[0.98]",
        collapsed && "justify-center px-0",
        active ? "bg-primary/14 font-semibold text-primary" : "font-medium text-foreground hover:bg-foreground/[0.06]",
      )}
    >
      {Icon ? <Icon className={cn("size-5 shrink-0", !active && "text-primary")} aria-hidden="true" /> : null}
      {collapsed ? <span className="sr-only">{children}</span> : <span>{children}</span>}
    </Link>
  );
}

function SidebarContent({
  pathname,
  collapsed = false,
  onNavigate,
}: {
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const { session } = useSession();
  const role = session?.role;
  const avatarUrl = useMyAvatar(session);
  const items = WORKSPACE_NAV.filter((e) => !e.action || can(role, e.action));
  const onProfile = matches(pathname, "/profil");

  return (
    <div className="no-scrollbar flex h-full flex-col gap-5 overflow-y-auto px-3 pb-4 pt-1">
      {/* Account sits at the top: nothing important lives at the bottom edge of a sidebar. */}
      {session ? (
        <Link
          href="/profil"
          onClick={onNavigate}
          aria-current={onProfile ? "page" : undefined}
          title={collapsed ? `Profil saya · ${session.nama}` : "Buka profil saya"}
          className={cn(
            "flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-foreground/[0.06]",
            collapsed && "justify-center",
            onProfile && "bg-primary/14",
          )}
        >
          <UserAvatar nama={session.nama} url={avatarUrl} size="sm" />
          {collapsed ? (
            <span className="sr-only">Profil saya</span>
          ) : (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{session.nama}</span>
              <span className="mt-0.5 block truncate text-xs text-muted">
                {ROLE_LABEL[session.role]}
                {session.demo ? " · demo" : ""}
              </span>
            </span>
          )}
        </Link>
      ) : null}

      <nav aria-label="Navigasi utama" className="space-y-1">
        {collapsed ? null : <p className="px-3 pb-1 text-xs font-semibold text-muted">Ruang kerja</p>}
        {items.map((e) => (
          <SidebarLink key={e.href} href={e.href} icon={e.icon} active={matches(pathname, e.href)} collapsed={collapsed} onNavigate={onNavigate}>
            {e.label}
          </SidebarLink>
        ))}
      </nav>

      {collapsed ? null : (
        <nav aria-label="Panduan" className="space-y-1">
          <p className="px-3 pb-1 text-xs font-semibold text-muted">Panduan</p>
          {GUIDE_NAV.map((e) => (
            <SidebarLink key={e.href} href={e.href} active={matches(pathname, e.href)} onNavigate={onNavigate}>
              {e.label}
            </SidebarLink>
          ))}
        </nav>
      )}
    </div>
  );
}

function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        clearSession();
        router.push("/masuk");
      }}
      className="inline-flex min-h-10 w-10 cursor-pointer items-center justify-center gap-2 rounded-full px-0 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 active:scale-[0.97] sm:min-h-11 sm:w-auto sm:px-4"
    >
      <LogOut className="size-5 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">Keluar</span>
      <span className="sr-only sm:hidden">Keluar</span>
    </button>
  );
}

function PublicChrome({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <Brand />
          <UserMenu />
        </div>
        <ScrollProgress />
      </header>
      <main id="isi" className="mx-auto w-full max-w-[90rem] flex-1 px-5 py-8 sm:px-8 sm:py-12 lg:px-10">
        {children}
      </main>
      <footer className="border-t border-border bg-surface px-5 py-10 text-sm text-muted sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-[90rem] flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-base font-semibold tracking-[-0.015em] text-foreground">Ashledger · DPKP Kota Surabaya</p>
            <p className="text-xs text-muted sm:text-sm">Assessing loss with accuracy and care.</p>
          </div>
          <nav aria-label="Informasi" className="flex flex-wrap gap-x-7 gap-y-2 text-sm sm:text-base">
            <Link href="/metodologi" className="transition-colors hover:text-notice-fg">Metodologi</Link>
            <Link href="/panduan" className="transition-colors hover:text-notice-fg">Panduan petugas</Link>
            <Link href="/kamus-data" className="transition-colors hover:text-notice-fg">Kamus data</Link>
            <Link href="/kondisi-saat-ini" className="transition-colors hover:text-notice-fg">Kondisi saat ini</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function DashboardChrome({ pathname, children }: { pathname: string; children: ReactNode }) {
  // Only mounted after the session is ready (client side), so reading storage here cannot mismatch server HTML.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [openPath, setOpenPath] = useState<string | null>(null);
  const drawerOpen = openPath === pathname;
  const title = pageTitle(pathname);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });

  return (
    <div className="flex min-h-screen flex-1 bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "material-sidebar sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border/60 transition-[width] duration-200 lg:flex",
          collapsed ? "w-[84px]" : "w-64",
        )}
      >
        <div className={cn("flex h-16 shrink-0 items-center gap-2 border-b border-border/60 px-4 mb-3", collapsed ? "justify-center px-2" : "justify-between")}>
          {collapsed ? null : <Brand />}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-expanded={!collapsed}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10 active:scale-[0.96]"
          >
            {collapsed ? <ChevronsRight className="size-5" aria-hidden="true" /> : <ChevronsLeft className="size-5" aria-hidden="true" />}
          </button>
        </div>
        <div className="min-h-0 flex-1">
          <SidebarContent pathname={pathname} collapsed={collapsed} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar: breadcrumb on desktop, menu trigger + title on mobile */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 material-chrome border-b border-border/60 px-3 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden sm:gap-3">
            <button
              type="button"
              onClick={() => setOpenPath((prev) => (prev === pathname ? null : pathname))}
              aria-expanded={drawerOpen}
              aria-controls="mobile-sidebar"
              aria-label={drawerOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-foreground/[0.06] sm:size-11 lg:hidden"
            >
              {drawerOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
            <p className="hidden truncate text-sm text-foreground lg:block">
              <span className="text-muted">Dashboard</span> / <span className="font-medium">{title}</span>
            </p>
            <div className="min-w-0 flex-1 leading-tight lg:hidden">
              <p className="truncate text-xs font-semibold text-primary sm:text-sm">Ashledger</p>
              <p className="truncate text-sm font-semibold text-foreground sm:text-base">{title}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <NotificationBell />
            <SyncStatus />
            <SignOutButton />
          </div>
        </header>

        <main id="isi" className="w-full min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto w-full max-w-[84rem]">{children}</div>
        </main>
      </div>

      {/* Mobile / tablet drawer */}
      <AnimatePresence>
        {drawerOpen ? (
          <>
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpenPath(null)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              id="mobile-sidebar"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: LEDGER_EASE }}
              className="fixed inset-y-0 left-0 z-50 material-sidebar flex w-[18rem] max-w-[85vw] flex-col border-r border-border/60 shadow-[var(--shadow-float)] lg:hidden"
            >
              <div className="flex h-16 shrink-0 items-center justify-between px-4">
                <Brand />
                <button
                  type="button"
                  onClick={() => setOpenPath(null)}
                  aria-label="Tutup menu navigasi"
                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-foreground hover:bg-foreground/[0.06]"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <SidebarContent pathname={pathname} onNavigate={() => setOpenPath(null)} />
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * Chooses the page chrome: the dashboard sidebar for signed-in users on workspace and guide pages,
 * the public header/footer for the landing page, sign-in, verification and anyone signed out.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { session, ready } = useSession();
  if (ready && session && !isPublicPath(pathname)) {
    return <DashboardChrome pathname={pathname}>{children}</DashboardChrome>;
  }
  return <PublicChrome>{children}</PublicChrome>;
}
