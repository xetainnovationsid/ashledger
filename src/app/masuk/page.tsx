import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Masuk" };

export default function MasukPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-15rem)] w-full max-w-md flex-col justify-center space-y-5 py-4">
      <div className="space-y-1.5 text-center">
        <p className="text-sm font-semibold text-primary">Ashledger · DPKP Kota Surabaya</p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Masuk</h1>
        <p className="text-sm text-muted">
          Gunakan akun Google atau email yang sudah terdaftar untuk membuka ruang kerja.
        </p>
      </div>
      <LoginForm />
    </div>
  );
}
