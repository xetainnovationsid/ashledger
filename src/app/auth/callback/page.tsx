"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClass, Card } from "@/components/ui";
import { setSession } from "@/lib/auth/session";
import { completeOAuthSignIn } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error_description") ?? params.get("error");
    if (oauthError) {
      Promise.resolve().then(() => {
        if (active) setError(oauthError);
      });
      return () => {
        active = false;
      };
    }

    completeOAuthSignIn(params.get("code"))
      .then((session) => {
        if (!active) return;
        setSession(session);
        router.replace(
          session.role === "validator" ? "/validasi" : session.role === "admin" ? "/admin/referensi" : "/kejadian",
        );
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Gagal menyelesaikan masuk dengan Google.");
      });

    return () => {
      active = false;
    };
  }, [router]);

  if (error) {
    return (
      <Card className="max-w-md space-y-4">
        <h1 className="text-xl font-semibold">Masuk belum berhasil</h1>
        <p role="alert" className="text-sm text-notice-fg">{error}</p>
        <Link href="/masuk" className={buttonClass("secondary")}>Kembali ke halaman masuk</Link>
      </Card>
    );
  }

  return (
    <Card className="max-w-md space-y-2">
      <h1 className="text-xl font-semibold">Menyelesaikan proses masuk…</h1>
      <p className="text-sm text-muted">Memeriksa akun dan peran pengguna di Ashledger.</p>
    </Card>
  );
}
