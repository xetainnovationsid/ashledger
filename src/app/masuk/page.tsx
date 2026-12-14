import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { LoginShowcase } from "@/components/login-showcase";

export const metadata: Metadata = { title: "Masuk" };

export default function MasukPage() {
  return (
    <div className="grid items-start gap-8 py-2 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-center lg:gap-10 lg:py-6">
      <div className="w-full space-y-5">
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-primary">Ashledger · DPKP Kota Surabaya</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Masuk</h1>
          <p className="text-sm leading-relaxed text-muted">
            Gunakan akun Google atau email yang sudah terdaftar untuk membuka ruang kerja.
          </p>
        </div>
        <LoginForm />
      </div>

      <LoginShowcase />
    </div>
  );
}
