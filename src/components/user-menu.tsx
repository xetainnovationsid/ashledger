"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { can, ROLE_LABEL } from "@/lib/auth/permissions";
import { SyncStatus } from "@/components/sync-status";
import { clearSession, useSession } from "@/lib/auth/session";

const linkClass = "rounded-md px-3 py-2 hover:bg-background";

/** Navigation that adapts to the signed-in role. Pure convenience; access is enforced server-side. */
export function UserMenu() {
  const router = useRouter();
  const { session, ready } = useSession();
  const role = session?.role;

  return (
    <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1 text-base">
      {session ? <Link href="/kejadian" className={linkClass}>Kejadian</Link> : null}
      {can(role, "validasi.tinjau") ? <Link href="/validasi" className={linkClass}>Validasi</Link> : null}
      {can(role, "dashboard.lihat") ? <Link href="/dashboard" className={linkClass}>Rekap</Link> : null}
      {can(role, "dashboard.lihat") ? <Link href="/kualitas-data" className={linkClass}>Kualitas data</Link> : null}
      {can(role, "audit.lihat") ? <Link href="/audit" className={linkClass}>Riwayat perubahan</Link> : null}
      {can(role, "referensi.ubah") ? <Link href="/admin/referensi" className={linkClass}>Data referensi</Link> : null}
      <Link href="/kondisi-saat-ini" className={linkClass}>Kondisi Saat Ini</Link>
      {ready && session ? (
        <span className="ml-2 flex flex-wrap items-center gap-2 border-l border-border pl-3">
          <SyncStatus />
          <span className="text-sm">
            {session.nama}
            <span className="block text-xs text-muted">{ROLE_LABEL[session.role]}{session.demo ? " · akun demo" : ""}</span>
          </span>
          <Button
            variant="ghost" className="min-h-10 px-3"
            onClick={() => { clearSession(); router.push("/masuk"); }}
          >
            Keluar
          </Button>
        </span>
      ) : ready ? (
        <Link href="/masuk" className={linkClass}>Masuk</Link>
      ) : null}
    </nav>
  );
}
