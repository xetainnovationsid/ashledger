"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { Badge, Button, Card, Field, inputClass } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/auth/permissions";
import { DEMO_USERS, setSession } from "@/lib/auth/session";
import { signInWithGoogle, signInWithPassword, supabaseConfigured } from "@/lib/supabase/client";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

export function LoginForm({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const captchaRequired = TURNSTILE_SITE_KEY.length > 0;
  const captchaReady = !captchaRequired || Boolean(captchaToken);

  if (!supabaseConfigured) {
    return (
      <Card className="max-w-xl space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3.5">
          <h2 className="text-xl font-semibold tracking-[-0.015em]">Pilih peran akun demo</h2>
          <Badge tone="notice">Mode lokal</Badge>
        </div>
        <p className="text-sm leading-relaxed text-muted">
          Supabase belum dikonfigurasi, sehingga aplikasi berjalan dengan penyimpanan lokal di perangkat ini. Akun demo
          di bawah hanya untuk menguji alur kerja tiap peran; bukan autentikasi produksi.
        </p>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {DEMO_USERS.map((u) => (
            <li key={u.userId}>
              <button
                type="button"
                className="group flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 bg-background/50 px-4 py-3 text-left transition-colors duration-150 hover:bg-surface-elevated"
                onClick={() => { setSession(u); router.push(u.role === "system_admin" ? "/admin/pengguna" : u.role === "validator" ? "/validasi" : u.role === "admin" ? "/admin/referensi" : "/kejadian"); }}
              >
                <div>
                  <span className="block font-medium text-foreground">{u.nama}</span>
                  <span className="font-mono text-xs text-muted">{ROLE_LABEL[u.role]}</span>
                </div>
                <ArrowRight className="size-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </Card>
    );
  }

  const formContent = (
    <>
      <Button
        variant="secondary"
        className="w-full"
        disabled={busy || !captchaReady}
        onClick={async () => {
          if (!captchaReady) return;
          setBusy(true);
          setError(null);
          try {
            await signInWithGoogle();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Masuk dengan Google belum berhasil.");
            setCaptchaToken(null);
            setCaptchaReset((n) => n + 1);
            setBusy(false);
          }
        }}
      >
        <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>Masuk dengan Google</span>
      </Button>

      <div className="relative flex items-center py-1">
        <div className="grow border-t border-border" />
        <span className="shrink px-3 font-mono text-xs text-muted">atau dengan email</span>
        <div className="grow border-t border-border" />
      </div>

      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!captchaReady) {
            setError("Selesaikan verifikasi captcha terlebih dahulu.");
            return;
          }
          setBusy(true);
          setError(null);
          try {
            const s = await signInWithPassword(email.trim(), password, captchaToken ?? undefined);
            setSession(s);
            router.push(s.role === "system_admin" ? "/admin/pengguna" : s.role === "validator" ? "/validasi" : s.role === "admin" ? "/admin/referensi" : "/kejadian");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Masuk belum berhasil.");
            setCaptchaToken(null);
            setCaptchaReset((n) => n + 1);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" autoComplete="username" required placeholder="nama@dpkp.surabaya.go.id" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Kata sandi" htmlFor="sandi" error={error ?? undefined}>
          <input id="sandi" type="password" autoComplete="current-password" required placeholder="••••••••" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {captchaRequired ? (
          <div className="space-y-1.5">
            <TurnstileWidget siteKey={TURNSTILE_SITE_KEY} resetSignal={captchaReset} onToken={setCaptchaToken} />
          </div>
        ) : null}
        <Button type="submit" className="w-full" disabled={busy || !captchaReady}>{busy ? "Memeriksa…" : "Masuk"}</Button>
      </form>
    </>
  );

  if (embedded) {
    return <div className="w-full space-y-5">{formContent}</div>;
  }

  return <Card className="w-full space-y-5">{formContent}</Card>;
}
