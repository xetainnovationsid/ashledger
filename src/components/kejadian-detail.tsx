"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuditTable } from "@/components/audit-table";
import { PhotoSection } from "@/components/photo-section";
import { ResultView } from "@/components/result-view";
import { ReviewPanel } from "@/components/review-panel";
import { Alert, Badge, Button, buttonClass, Card, CardHeader } from "@/components/ui";
import { useOnline } from "@/components/pwa";
import { can } from "@/lib/auth/permissions";
import { assessIncident, KATEGORI_LABEL } from "@/lib/calc/assess";
import { useActor, useReferenceFor } from "@/lib/db/hooks";
import { dapatDiubah, db, deleteDraft } from "@/lib/db/local";
import { tandaiPendataanSelesai } from "@/lib/db/workflow";
import { downloadReport } from "@/lib/pdf/download";
import { resolve, syncNow } from "@/lib/sync/client";
import { humanizeSyncError } from "@/lib/sync/error-messages";
import { useSession } from "@/lib/auth/session";
import { cleanVersionLabel, jenisLabel, penyebabLabel, STATUS_LABEL, formatNumber } from "@/lib/labels";
import { ubahUrl } from "@/lib/routes";
import { formatRupiah } from "@/lib/money";
import { terbitkanBerkas } from "@/lib/verifikasi/terbitkan";
import { buatQrDataUrl } from "@/lib/verifikasi/qr";
import { getBaseUrl, buildVerifikasiUrl } from "@/lib/verifikasi/url";
import { supabaseBrowser } from "@/lib/supabase/client";

export function KejadianDetail({ id }: { id: string }) {
  const router = useRouter();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [terbitBusy, setTerbitBusy] = useState(false);
  const [resolveBusy, setResolveBusy] = useState(false);
  const [terbitHasil, setTerbitHasil] = useState<{ nomor: string; url: string } | null>(null);
  const [terbitError, setTerbitError] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [highlightSync, setHighlightSync] = useState(false);
  const syncAnchorRef = useRef<HTMLDivElement | null>(null);
  const online = useOnline();
  const { actor } = useActor();
  const { session } = useSession();
  const k = useLiveQuery(() => db().kejadian.get(id), [id], null);
  const komentar = useLiveQuery(() => db().komentar.where("kejadianId").equals(id).sortBy("waktu"), [id], []);
  const reference = useReferenceFor(k);

  const hasSyncNotice = Boolean(
    k && ((k.syncState === "konflik" && session) || (k.syncState === "menunggu" && k.syncError)),
  );

  useEffect(() => {
    if (!hasSyncNotice) return;
    if (typeof window === "undefined" || window.location.hash !== "#kendala-sinkron") return;
    const el = syncAnchorRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
    const startTimer = window.setTimeout(() => setHighlightSync(true), 0);
    const stopTimer = window.setTimeout(() => setHighlightSync(false), 3000);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(stopTimer);
    };
  }, [hasSyncNotice, k?.id]);

  if (k === null || !actor) return <p className="text-muted">Memuat…</p>;
  const canSee = k && (can(actor.role, "kejadian.lihat_semua") || k.dibuatOleh === actor.userId);
  if (!k || !canSee) {
    return (
      <div className="space-y-4">
        <p>Kejadian tidak ditemukan atau tidak dapat Anda lihat di perangkat ini.</p>
        <Link href="/kejadian" className={buttonClass("secondary")}>Kembali ke daftar</Link>
      </div>
    );
  }

  const assessment = assessIncident(k.jenisObjek, k.komponen, reference);
  const own = k.dibuatOleh === actor.userId && can(actor.role, "kejadian.buat");
  const editable = own && dapatDiubah(k.status);
  const finals = k.komponen.filter((c) => c.keputusan === "ditaksir" && c.nilaiFinal !== null);
  const totalFinal = finals.reduce((s, c) => s + (c.nilaiFinal as number), 0);
  const bolehTerbit =
    can(actor.role, "berkas.terbitkan") &&
    session?.demo === false &&
    !k.isDummy &&
    (k.status === "divalidasi" || k.status === "ditutup") &&
    k.syncState === "tersinkron";
  const row = (label: string, value: string) => (
    <div className="rounded-xl border border-border/60 bg-background/55 px-3.5 py-2.5">
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className="mt-1 text-sm text-foreground sm:text-base">{value}</dd>
    </div>
  );
  const statusTone =
    k.status === "diajukan" ? "info" : k.status === "dikembalikan" ? "notice" : k.status === "divalidasi" ? "success" : "neutral";

  return (
    <div className="space-y-6">
      <header className="space-y-3 border-b border-border/80 pb-6">
        <p className="text-sm font-semibold text-primary">Detail Kejadian</p>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">{jenisLabel(k.jenisObjek)}</h1>
          <Badge tone={statusTone}>{STATUS_LABEL[k.status]}</Badge>
          {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
          {k.isDummy ? <Badge tone="notice">Data contoh</Badge> : null}
        </div>
        {k.status === "dikembalikan" && k.catatanPengembalian ? (
          <Alert tone="notice" title="Catatan validator">
            {k.catatanPengembalian}
          </Alert>
        ) : null}
        {k.snapshot ? (
          <p className="text-sm text-muted">
            Diajukan {new Date(k.snapshot.dibuatPada).toLocaleString("id-ID")} · versi referensi “{cleanVersionLabel(k.snapshot.refLabel)}”
            {reference.versi.status === "tervalidasi" ? "(tervalidasi DPKP, lingkup bangunan)" : "(perlu divalidasi DPKP)"}
          </p>
        ) : null}
      </header>

      {k.syncState === "konflik" && session ? (
        <div
          id="kendala-sinkron"
          ref={syncAnchorRef}
          tabIndex={-1}
          className={`rounded-2xl transition-shadow duration-300 focus:outline-none ${
            highlightSync ? "ring-2 ring-notice-fg ring-offset-2 ring-offset-background" : ""
          }`}
        >
          <Alert
            tone="notice"
            title="Data ini bentrok karena diubah di dua tempat"
            action={
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={resolveBusy}
                  onClick={async () => {
                    setResolveBusy(true);
                    try { await resolve(session, k.id, "server"); } finally { setResolveBusy(false); }
                  }}
                >
                  {resolveBusy ? "Menyelesaikan…" : "Pakai versi pusat (server)"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={resolveBusy}
                  onClick={async () => {
                    setResolveBusy(true);
                    try { await resolve(session, k.id, "perangkat"); } finally { setResolveBusy(false); }
                  }}
                >
                  {resolveBusy ? "Menyelesaikan…" : "Pakai versi HP/laptop ini"}
                </Button>
              </div>
            }
          >
            {humanizeSyncError(k.syncError)} Tidak ada data yang dihapus otomatis — silakan pilih versi mana yang mau disimpan.
          </Alert>
        </div>
      ) : k.syncState === "menunggu" && k.syncError ? (
        <div
          id="kendala-sinkron"
          ref={syncAnchorRef}
          tabIndex={-1}
          className={`rounded-2xl transition-shadow duration-300 focus:outline-none ${
            highlightSync ? "ring-2 ring-notice-fg ring-offset-2 ring-offset-background" : ""
          }`}
        >
          <Alert
            tone="notice"
            title="Data ini belum berhasil dikirim ke pusat"
            action={
              session && online ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={syncBusy}
                  onClick={async () => {
                    setSyncBusy(true);
                    try {
                      await syncNow(session);
                    } finally {
                      setSyncBusy(false);
                    }
                  }}
                >
                  {syncBusy ? "Mengirim…" : "Coba kirim ulang"}
                </Button>
              ) : null
            }
          >
            {humanizeSyncError(k.syncError)}
          </Alert>
        </div>
      ) : null}

      <Card className="space-y-4">
        <CardHeader eyebrow="Data Kejadian" title="Informasi lokasi dan peristiwa" />
        <dl className="grid gap-3 sm:grid-cols-2">
          {row("Tanggal", k.tanggal)}
          {row("Jam", k.jam ?? `Tidak diisi${k.kolomTidakDiisi.jam ? `: ${k.kolomTidakDiisi.jam}` : ""}`)}
          {row("Alamat", k.alamat || "-")}
          {row("Kecamatan", k.kecamatan || "-")}
          {row("Kelurahan", k.kelurahan || "-")}
          {row("Koordinat", k.lat !== null && k.lng !== null ? `${k.lat}, ${k.lng}` : `Tidak diisi${k.kolomTidakDiisi.lat ? `: ${k.kolomTidakDiisi.lat}` : ""}`)}
          {row("Penyebab", k.penyebab ? penyebabLabel(k.penyebab) : `Belum ditentukan${k.kolomTidakDiisi.penyebab ? `: ${k.kolomTidakDiisi.penyebab}` : ""}`)}
          {row("Luas terdampak", k.luasTerdampakM2 !== null ? `${formatNumber(k.luasTerdampakM2, 2)} m²` : "Tidak diisi")}
          {row("Korban", `${k.korbanLuka} luka, ${k.korbanMeninggal} meninggal`)}
          {row("Penilai", k.penilai || "-")}
          {k.ditutupPada ? row("Ditutup", new Date(k.ditutupPada).toLocaleString("id-ID")) : null}
        </dl>
      </Card>

      <ResultView components={k.komponen} assessment={assessment} taksirCepat={k.taksirCepat} catatanTidakLangsung={k.catatanTidakLangsung} />

      {finals.length > 0 ? (
        <Card className="space-y-4">
          <CardHeader eyebrow="Hasil Validasi" title="Nilai final tervalidasi" />
          <ul className="space-y-2.5">
            {finals.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-border/80 bg-background/70 p-3.5"
              >
                <span>
                  <span className="font-medium text-foreground">{KATEGORI_LABEL[c.kategori]}</span>
                  <span className="block text-sm text-muted">
                    {c.validatorNama} · {c.tanggalValidasi ? new Date(c.tanggalValidasi).toLocaleDateString("id-ID") : ""}
                    {c.alasanRevisi ? ` · revisi: ${c.alasanRevisi}` : ""}
                  </span>
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatRupiah(c.nilaiFinal as number)}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-border/70 pt-3 font-mono text-sm tabular-nums">
            <span className="font-semibold text-muted">Total nilai final</span>
            <span className="text-lg font-semibold text-primary">{formatRupiah(totalFinal)}</span>
          </div>
        </Card>
      ) : null}

      {can(actor.role, "validasi.tinjau") ? <ReviewPanel k={k} reference={reference} actor={actor} /> : null}

      {komentar && komentar.length > 0 ? (
        <Card className="space-y-4">
          <CardHeader eyebrow="Komunikasi" title="Catatan" />
          <ul className="space-y-2.5">
            {komentar.map((c) => (
              <li key={c.id} className="rounded-xl border border-border/75 bg-background/65 p-3.5 space-y-1">
                <p className="font-mono text-xs text-muted">
                  {c.penulisNama} · {new Date(c.waktu).toLocaleString("id-ID")}
                </p>
                <p className="text-sm leading-relaxed text-foreground sm:text-base">{c.isi}</p>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <PhotoSection kejadianId={k.id} components={k.komponen} editable={editable} />

      {can(actor.role, "audit.lihat") ? (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Riwayat perubahan</h2>
          <AuditTable recordIds={[k.id]} />
        </section>
      ) : null}

      {terbitHasil || terbitError ? (
        <Alert
          role="status"
          tone={terbitError ? "notice" : "success"}
          title={
            terbitError
              ? "Terjadi kesalahan"
              : "Berkas terverifikasi diterbitkan"
          }
        >
          {terbitError
            ? terbitError
            : `No. ${terbitHasil?.nomor}. PDF sudah diunduh, QR ada di bagian Verifikasi Keaslian. `}
          {terbitHasil?.url && (
            <a href={terbitHasil.url} target="_blank" rel="noopener noreferrer" className="underline">
              Lihat tautan verifikasi
            </a>
          )}
        </Alert>
      ) : null}

      {!bolehTerbit &&
      can(actor.role, "berkas.terbitkan") &&
      session?.demo === false &&
      !k.isDummy &&
      (k.status === "divalidasi" || k.status === "ditutup") ? (
        <p className="text-sm text-muted">Sinkronkan kejadian ke server dulu sebelum menerbitkan berkas.</p>
      ) : null}

      {!online && bolehTerbit ? (
        <p className="text-sm text-muted">Perlu koneksi internet untuk menerbitkan berkas terverifikasi.</p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {editable ? <Link href={ubahUrl(k.id)} className={buttonClass()}>Lanjutkan pengisian</Link> : null}
        {editable && k.pendataanBerlanjut ? (
          <Button variant="secondary" onClick={() => tandaiPendataanSelesai(k.id, actor)}>Tandai pendataan selesai</Button>
        ) : null}
        {own && k.status === "draft" ? (
          <Button
            variant="secondary"
            onClick={async () => {
              if (window.confirm("Hapus draf ini beserta fotonya dari perangkat? Tindakan ini tidak dapat dibatalkan.")) {
                await deleteDraft(k.id);
                router.push("/kejadian");
              }
            }}
          >
            Hapus draf
          </Button>
        ) : null}
        {k.status !== "draft" ? (
          <Button
            variant="secondary" disabled={pdfBusy}
            onClick={async () => {
              setPdfBusy(true);
              try { await downloadReport(k); } finally { setPdfBusy(false); }
            }}
          >
            {pdfBusy ? "Menyusun PDF…" : "Unduh laporan PDF"}
          </Button>
        ) : null}
        {bolehTerbit && online ? (
          <Button
            variant="secondary"
            disabled={terbitBusy}
            onClick={async () => {
              setTerbitError(null);
              setTerbitHasil(null);
              setTerbitBusy(true);
              let nomor: string | null = null;
              try {
                const base = getBaseUrl();
                if (!base) {
                  setTerbitError("Alamat publik aplikasi belum diatur (NEXT_PUBLIC_APP_URL). Berkas belum diterbitkan.");
                  return;
                }
                const hasil = await terbitkanBerkas(supabaseBrowser(), k.id);
                if (!hasil.ok) {
                  setTerbitError(hasil.pesan);
                  return;
                }
                nomor = hasil.nomor;
                const url = buildVerifikasiUrl(base, hasil.token);
                const qrDataUrl = await buatQrDataUrl(url);
                await downloadReport(k, { nomor: hasil.nomor, url, qrDataUrl });
                setTerbitHasil({ nomor: hasil.nomor, url });
              } catch {
                setTerbitError(
                  nomor
                    ? `Berkas sudah diterbitkan (No. ${nomor}) tetapi PDF gagal dibuat. Tekan tombol lagi untuk mengulang.`
                    : "Berkas belum dapat diterbitkan. Coba lagi nanti.",
                );
              } finally {
                setTerbitBusy(false);
              }
            }}
          >
            {terbitBusy ? "Menerbitkan…" : "Terbitkan berkas terverifikasi"}
          </Button>
        ) : null}
        <Link href="/kejadian" className={buttonClass("ghost")}>Kembali ke daftar</Link>
      </div>
    </div>
  );
}
