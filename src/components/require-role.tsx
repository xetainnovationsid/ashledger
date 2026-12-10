"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui";
import { can, ROLE_LABEL, type Action } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";

/**
 * Shows its children only to a signed-in user whose role allows `action`.
 * This shapes the interface only; real enforcement is in the database (RLS and triggers).
 */
export function RequireRole({ action, children }: { action: Action; children: ReactNode }) {
  const { session, ready } = useSession();
  if (!ready) return <p className="text-muted">Memuat…</p>;
  if (!session) {
    return (
      <div className="space-y-4">
        <p>Masuk terlebih dahulu untuk melanjutkan.</p>
        <Link href="/masuk" className={buttonClass()}>Masuk</Link>
      </div>
    );
  }
  if (!can(session.role, action)) {
    return (
      <div className="space-y-4">
        <p>Halaman ini tidak tersedia untuk peran {ROLE_LABEL[session.role]}.</p>
        <Link href="/kejadian" className={buttonClass("secondary")}>Kembali ke daftar kejadian</Link>
      </div>
    );
  }
  return <>{children}</>;
}

/** For pages any signed-in role may open. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { session, ready } = useSession();
  if (!ready) return <p className="text-muted">Memuat…</p>;
  if (!session) {
    return (
      <div className="space-y-4">
        <p>Masuk terlebih dahulu untuk melanjutkan.</p>
        <Link href="/masuk" className={buttonClass()}>Masuk</Link>
      </div>
    );
  }
  return <>{children}</>;
}
