"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge, buttonClass, cn } from "@/components/ui";
import { can, ROLE_LABEL } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";

const onDarkPrimary =
  "inline-flex min-h-12 items-center justify-center gap-2 bg-[#facc15] px-6 text-base font-semibold text-[#071440] transition-colors duration-150 hover:bg-[#fde047]";
const onDarkSecondary =
  "inline-flex min-h-12 items-center justify-center gap-2 border border-border bg-surface px-6 text-base font-medium text-foreground transition-colors duration-150 hover:border-foreground/50 hover:bg-[#143088]";

/** Shortcuts on the home page that match the signed-in role. */
export function HomeActions({
  align = "left",
  tone = "light",
}: {
  align?: "left" | "center";
  tone?: "light" | "onDark";
}) {
  const { session, ready } = useSession();
  const centered = align === "center";
  const dark = tone === "onDark";
  const primaryCls = dark ? onDarkPrimary : buttonClass();
  const secondaryCls = dark ? onDarkSecondary : buttonClass("secondary");

  if (!ready) return <div className="h-12" aria-hidden="true" />;
  if (!session) {
    return (
      <div className={cn("flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center", centered && "sm:justify-center")}>
        <Link href="/masuk" className={cn(primaryCls, "group w-full sm:w-auto")}>
          <span>Masuk ke aplikasi</span>
          <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <Link href="/kondisi-saat-ini" className={cn(secondaryCls, "w-full sm:w-auto")}>
          Lihat kondisi saat ini
        </Link>
      </div>
    );
  }
  const role = session.role;
  return (
    <div className={cn("space-y-3", centered && "flex flex-col items-center")}>
      <div className={cn("flex flex-wrap items-center gap-2 text-sm", dark ? "text-white/80" : "text-muted", centered && "justify-center")}>
        <span>
          Masuk sebagai <strong className={cn("font-semibold", dark ? "text-white" : "text-foreground")}>{session.nama}</strong>
        </span>
        {dark ? (
          <span className="inline-flex items-center rounded-md border border-[#facc15]/40 bg-[#facc15]/15 px-2 py-0.5 text-xs font-medium text-[#fde047]">
            {ROLE_LABEL[role]}
          </span>
        ) : (
          <Badge tone="info">{ROLE_LABEL[role]}</Badge>
        )}
      </div>
      <div className={cn("flex flex-wrap gap-2.5", centered && "justify-center")}>
        {can(role, "kejadian.buat") ? (
          <Link href="/kejadian/baru" className={cn(primaryCls, "group")}>
            <span>Mulai penilaian baru</span>
            <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        ) : null}
        <Link href="/kejadian" className={can(role, "kejadian.buat") ? secondaryCls : primaryCls}>
          Daftar kejadian
        </Link>
        {can(role, "validasi.tinjau") ? <Link href="/validasi" className={secondaryCls}>Antrean validasi</Link> : null}
        {can(role, "dashboard.lihat") ? <Link href="/dashboard" className={secondaryCls}>Rekap</Link> : null}
        {can(role, "referensi.ubah") ? <Link href="/admin/referensi" className={secondaryCls}>Data referensi</Link> : null}
      </div>
    </div>
  );
}



