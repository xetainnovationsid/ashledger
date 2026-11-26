"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { can, ROLE_LABEL } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";

/** Shortcuts on the home page that match the signed-in role. */
export function HomeActions() {
  const { session, ready } = useSession();
  if (!ready) return <div className="h-12" aria-hidden="true" />;
  if (!session) {
    return (
      <div className="flex flex-wrap gap-3">
        <Link href="/masuk" className={buttonClass()}>Masuk</Link>
        <Link href="/kondisi-saat-ini" className={buttonClass("secondary")}>Lihat kondisi saat ini</Link>
      </div>
    );
  }
  const role = session.role;
  return (
    <div className="space-y-3">
      <p className="text-muted">Masuk sebagai {session.nama} ({ROLE_LABEL[role]}).</p>
      <div className="flex flex-wrap gap-3">
        {can(role, "kejadian.buat") ? <Link href="/kejadian/baru" className={buttonClass()}>Mulai penilaian baru</Link> : null}
        <Link href="/kejadian" className={buttonClass(can(role, "kejadian.buat") ? "secondary" : "primary")}>Daftar kejadian</Link>
        {can(role, "validasi.tinjau") ? <Link href="/validasi" className={buttonClass("secondary")}>Antrean validasi</Link> : null}
        {can(role, "dashboard.lihat") ? <Link href="/dashboard" className={buttonClass("secondary")}>Rekap</Link> : null}
        {can(role, "referensi.ubah") ? <Link href="/admin/referensi" className={buttonClass("secondary")}>Data referensi</Link> : null}
      </div>
    </div>
  );
}
