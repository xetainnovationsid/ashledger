"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, Field, inputClass } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/auth/permissions";
import { DEMO_USERS, setSession } from "@/lib/auth/session";
import { signInWithPassword, supabaseConfigured } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!supabaseConfigured) {
    return (
      <Card className="max-w-xl space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">Pilih akun demo</h2>
          <Badge tone="notice">Mode lokal</Badge>
        </div>
        <p className="text-muted">
          Supabase belum dikonfigurasi, sehingga aplikasi berjalan dengan data di perangkat ini. Akun demo di bawah
          hanya untuk mencoba alur; bukan autentikasi sungguhan.
        </p>
        <ul className="space-y-2">
          {DEMO_USERS.map((u) => (
            <li key={u.userId}>
              <Button
                variant="secondary" className="w-full justify-between"
                onClick={() => { setSession(u); router.push(u.role === "validator" ? "/validasi" : u.role === "admin" ? "/admin/referensi" : "/kejadian"); }}
              >
                <span>{u.nama}</span>
                <span className="text-sm text-muted">{ROLE_LABEL[u.role]}</span>
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <Card className="max-w-md space-y-4">
      <h2 className="text-xl font-semibold">Masuk</h2>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            setSession(await signInWithPassword(email.trim(), password));
            router.push("/kejadian");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Masuk belum berhasil.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" autoComplete="username" required className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Kata sandi" htmlFor="sandi" error={error ?? undefined}>
          <input id="sandi" type="password" autoComplete="current-password" required className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</Button>
      </form>
    </Card>
  );
}
