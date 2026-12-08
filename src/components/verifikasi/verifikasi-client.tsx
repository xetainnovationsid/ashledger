"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Badge, Button, Card } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { toViewModel, type RpcResult, type VerificationStatus } from "@/lib/verifikasi/view-model";

const TOKEN_PATTERN = /^[0-9a-f]{64}$/i;

type ViewState = "loading" | "result" | "error" | "offline" | "invalid_token";

export function VerifikasiClient() {
  const params = useSearchParams();
  const token = params.get("t") ?? "";

  const [state, setState] = useState<ViewState>(() => {
    if (!token || !TOKEN_PATTERN.test(token)) return "invalid_token";
    if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
    return "loading";
  });
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [result, setResult] = useState(toViewModel(null));

  const verifyToken = useCallback(async () => {
    if (!token || !TOKEN_PATTERN.test(token)) {
      setState("invalid_token");
      return;
    }

    setState("loading");
    try {
      const sb = supabaseBrowser();
      const { data, error } = await sb.rpc("verifikasi_berkas", { p_token: token });

      if (error) {
        setErrorMsg("Tidak dapat memeriksa berkas saat ini. Periksa koneksi Anda lalu coba lagi.");
        setState("error");
        return;
      }

      const vm = toViewModel((data?.[0] as RpcResult | null) ?? null);
      setResult(vm);
      setState("result");
    } catch {
      setErrorMsg("Tidak dapat memeriksa berkas saat ini. Periksa koneksi Anda lalu coba lagi.");
      setState("error");
    }
  }, [token]);

  useEffect(() => {
    if (!token || !TOKEN_PATTERN.test(token)) {
      return;
    }

    const checkOnline = () => {
      if (navigator.onLine === false) {
        setState("offline");
      } else if (state === "offline") {
        // Kembali online, coba verifikasi lagi
        verifyToken();
      }
    };

    // Jika offline saat awal, jangan jalankan verifikasi
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }

    // Jalankan verifikasi
    // eslint-disable-next-line react-hooks/set-state-in-effect
    verifyToken();

    // Dengarkan event online/offline
    window.addEventListener("online", checkOnline);
    window.addEventListener("offline", checkOnline);

    return () => {
      window.removeEventListener("online", checkOnline);
      window.removeEventListener("offline", checkOnline);
    };
  }, [token, state, verifyToken]);

  if (state === "offline") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Verifikasi berkas</h1>
        </div>
        <Alert tone="notice" title="Perlu koneksi internet">
          Koneksi internet diperlukan untuk memverifikasi keaslian berkas. Pastikan perangkat Anda terhubung ke jaringan dan coba lagi.
        </Alert>
      </div>
    );
  }

  if (state === "invalid_token") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Verifikasi berkas</h1>
        </div>
        <Card className="space-y-4">
          <div role="status">
            <Badge tone="notice">Dokumen tidak ditemukan</Badge>
            <p className="mt-2 text-sm">Tautan atau kode tidak dikenali. Periksa kembali kode QR pada dokumen.</p>
          </div>
        </Card>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Verifikasi berkas</h1>
        </div>
        <Alert tone="notice" title="Terjadi kesalahan">
          {errorMsg}
        </Alert>
        <Button onClick={() => verifyToken()}>Coba lagi</Button>
      </div>
    );
  }

  if (state === "loading") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Verifikasi berkas</h1>
        </div>
        <Card className="space-y-4">
          <p className="text-muted">Memverifikasi berkas…</p>
        </Card>
      </div>
    );
  }

  // state === "result"
  const statusTone: Record<VerificationStatus, "success" | "notice"> = {
    tidak_ditemukan: "notice",
    tidak_dapat_diverifikasi: "notice",
    dibatalkan: "notice",
    aktif_sesuai: "success",
    aktif_berubah: "notice",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Verifikasi berkas</h1>
      </div>

      <Card className="space-y-6">
        <div role="status" className="space-y-4">
          <div>
            <Badge tone={statusTone[result.status]}>{result.statusLabel}</Badge>
            <p className="mt-2 text-sm text-muted">{result.keterangan}</p>
          </div>

          {result.nomorBerkas && (
            <div className="border-t border-border/60 pt-4">
              <dl className="rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5 space-y-2">
                <div>
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Nomor berkas</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground sm:text-base">{result.nomorBerkas}</dd>
                </div>
              </dl>
            </div>
          )}

          {(result.diterbitkanPada || result.tanggalValidasi || result.peranValidator) && (
            <dl className="border-t border-border/60 pt-4 space-y-3">
              {result.diterbitkanPada && (
                <div className="rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Diterbitkan pada</dt>
                  <dd className="mt-1 text-sm text-foreground sm:text-base">{result.diterbitkanPada}</dd>
                </div>
              )}

              {result.tanggalValidasi && (
                <div className="rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Tanggal validasi</dt>
                  <dd className="mt-1 text-sm text-foreground sm:text-base">{result.tanggalValidasi}</dd>
                </div>
              )}

              {result.peranValidator && (
                <div className="rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Divalidasi oleh</dt>
                  <dd className="mt-1 text-sm text-foreground sm:text-base">{result.peranValidator}</dd>
                </div>
              )}
            </dl>
          )}

          {result.tampilNilai ? (
            <div className="border-t border-border/60 pt-4 space-y-3">
              <p className="text-sm font-medium text-foreground">Rentang nilai kerugian</p>
              <dl className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Minimum</dt>
                  <dd className="mt-1 font-mono font-semibold text-foreground">{result.nilaiMin}</dd>
                </div>
                <div className="rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Nilai akhir</dt>
                  <dd className="mt-1 font-mono font-semibold text-foreground">{result.nilaiFinal}</dd>
                </div>
                <div className="rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-muted">Maksimum</dt>
                  <dd className="mt-1 font-mono font-semibold text-foreground">{result.nilaiMax}</dd>
                </div>
              </dl>
            </div>
          ) : result.nomorBerkas && !result.tampilNilai ? (
            <div className="border-t border-border/60 pt-4 rounded-[3px] border border-border/60 bg-background/55 px-3.5 py-2.5">
              <p className="text-sm text-muted">Nilai kerugian tidak ditampilkan pada halaman publik.</p>
            </div>
          ) : null}

          <div className="border-t border-border/60 pt-4 text-xs text-muted space-y-2">
            <p>Halaman ini hanya memeriksa keaslian berkas yang diterbitkan melalui Ashledger. Rincian kejadian tidak ditampilkan.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
