"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SyncStatus } from "@/components/sync-status";
import { Button } from "@/components/ui";
import { can, ROLE_LABEL } from "@/lib/auth/permissions";
import { clearSession, useSession } from "@/lib/auth/session";
import type { Role } from "@/lib/calc/status";

const linkClass = "block rounded-md px-3 py-2 hover:bg-background";

function NavLinks({ role, signedIn }: { role: Role | undefined; signedIn: boolean }) {
  return (
    <>
      {signedIn ? <Link href="/kejadian" className={linkClass}>Kejadian</Link> : null}
      {can(role, "validasi.tinjau") ? <Link href="/validasi" className={linkClass}>Validasi</Link> : null}
      {can(role, "dashboard.lihat") ? <Link href="/dashboard" className={linkClass}>Rekap</Link> : null}
      {can(role, "dashboard.lihat") ? <Link href="/kualitas-data" className={linkClass}>Kualitas data</Link> : null}
      {can(role, "audit.lihat") ? <Link href="/audit" className={linkClass}>Riwayat perubahan</Link> : null}
      {can(role, "referensi.ubah") ? <Link href="/admin/referensi" className={linkClass}>Data referensi</Link> : null}
      <Link href="/kondisi-saat-ini" className={linkClass}>Kondisi Saat Ini</Link>
    </>
  );
}

/**
 * Navigation that adapts to the signed-in role (convenience only; access is enforced by the database).
 * On phones the links collapse into a menu so the header stays compact.
 */
export function UserMenu() {
  const router = useRouter();
  const { session, ready } = useSession();
  const role = session?.role;

  const account =
    ready && session ? (
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 md:ml-2 md:border-l md:border-border md:py-0 md:pl-3">
        <SyncStatus />
        <span className="text-sm">
          {session.nama}
          <span className="block text-xs text-muted">{ROLE_LABEL[session.role]}{session.demo ? " · akun demo" : ""}</span>
        </span>
        <Button variant="ghost" className="min-h-10 px-3" onClick={() => { clearSession(); router.push("/masuk"); }}>
          Keluar
        </Button>
      </div>
    ) : ready ? (
      <Link href="/masuk" className={linkClass}>Masuk</Link>
    ) : null;

  return (
    <>
      <nav aria-label="Navigasi utama" className="hidden items-center gap-1 text-base md:flex">
        <NavLinks role={role} signedIn={!!session} />
        {account}
      </nav>
      <details className="relative md:hidden">
        <summary className="inline-flex min-h-12 cursor-pointer list-none items-center rounded-lg border border-border px-4 text-base font-medium [&::-webkit-details-marker]:hidden">
          Menu
        </summary>
        <nav aria-label="Navigasi utama" className="absolute right-0 z-20 mt-2 w-72 max-w-[90vw] rounded-lg border border-border bg-surface p-2 text-base shadow-md">
          <NavLinks role={role} signedIn={!!session} />
          {account}
        </nav>
      </details>
    </>
  );
}
