"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSession } from "@/lib/auth/session";

export function BackButton({ href = "/" }: { href?: string }) {
  const { session, ready } = useSession();
  const target = ready && session && href === "/" ? "/kejadian" : href;

  return (
    <Link
      href={target}
      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[3px] border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition-colors duration-150 hover:border-foreground/35 hover:bg-surface-elevated active:translate-y-[0.5px]"
      aria-label="Kembali"
    >
      <ArrowLeft className="size-4" />
      <span>Kembali</span>
    </Link>
  );
}
