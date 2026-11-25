"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuditTable } from "@/components/audit-table";
import { PhotoSection } from "@/components/photo-section";
import { ResultView } from "@/components/result-view";
import { ReviewPanel } from "@/components/review-panel";
import { Badge, Button, buttonClass, Card } from "@/components/ui";
import { can } from "@/lib/auth/permissions";
import { assessIncident, KATEGORI_LABEL } from "@/lib/calc/assess";
import { useActor, useReferenceFor } from "@/lib/db/hooks";
import { dapatDiubah, db, deleteDraft } from "@/lib/db/local";
import { tandaiPendataanSelesai } from "@/lib/db/workflow";
import { downloadReport } from "@/lib/pdf/download";
import { resolve } from "@/lib/sync/client";
import { useSession } from "@/lib/auth/session";
import { jenisLabel, penyebabLabel, STATUS_LABEL, formatNumber } from "@/lib/labels";
import { ubahUrl } from "@/lib/routes";
import { formatRupiah } from "@/lib/money";

export function KejadianDetail({ id }: { id: string }) {
  const router = useRouter();
  const [pdfBusy, setPdfBusy] = useState(false);
  const { actor } = useActor();
  const { session } = useSession();
  const k = useLiveQuery(() => db().kejadian.get(id), [id], null);
  const komentar = useLiveQuery(() => db().komentar.where("kejadianId").equals(id).sortBy("waktu"), [id], []);
  const reference = useReferenceFor(k);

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
  const row = (label: string, value: string) => (
    <div><dt className="text-sm text-muted">{label}</dt><dd>{value}</dd></div>
  );

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{jenisLabel(k.jenisObjek)}</h1>
          <Badge tone={k.status === "draft" ? "neutral" : "info"}>{STATUS_LABEL[k.status]}</Badge>
          {k.pendataanBerlanjut ? <Badge tone="notice">Dalam pendataan</Badge> : null}
          {k.isDummy ? <Badge tone="notice">Data contoh</Badge> : null}
        </div>
        {k.status === "dikembalikan" && k.catatanPengembalian ? (
          <p className="rounded-lg bg-notice-bg p-3 text-notice-fg">Catatan validator: {k.catatanPengembalian}</p>
        ) : null}
        {k.snapshot ? (
          <p className="text-sm text-muted">
            Diajukan {new Date(k.snapshot.dibuatPada).toLocaleString("id-ID")} · versi referensi “{k.snapshot.refLabel}”
            (perlu divalidasi DPKP)
          </p>
        ) : null}
      </header>

      {k.syncState === "konflik" && session ? (
        <Card className="space-y-3 bg-notice-bg text-notice-fg">
          <h2 className="text-lg font-semibold">Perubahan di server dan di perangkat ini berbeda</h2>
          <p className="text-sm">
            Record ini diubah di dua tempat. Tidak ada yang ditimpa. Pilih versi yang dipakai; versi lainnya tidak dikirim.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => resolve(session, k.id, "server")}>Pakai versi server</Button>
            <Button variant="secondary" onClick={() => resolve(session, k.id, "perangkat")}>Pertahankan versi perangkat ini</Button>
          </div>
        </Card>
      ) : null}

      <Card>
        <dl className="grid gap-3 sm:grid-cols-2">
          {row("Tanggal", k.tanggal)}
          {row("Jam", k.jam ?? `Tidak diisi${k.kolomTidakDiisi.jam ? `: ${k.kolomTidakDiisi.jam}` : ""}`)}
          {row("Alamat", k.alamat || "-")}
          {row("Kecamatan", k.kecamatan || "-")}
          {row("Koordinat", k.lat !== null && k.lng !== null ? `${k.lat}, ${k.lng}` : `Tidak diisi${k.kolomTidakDiisi.lat ? `: ${k.kolomTidakDiisi.lat}` : ""}`)}
          {row("Penyebab", k.penyebab ? penyebabLabel(k.penyebab) : `Belum ditentukan${k.kolomTidakDiisi.penyebab ? `: ${k.kolomTidakDiisi.penyebab}` : ""}`)}
          {row("Luas terdampak", k.luasTerdampakM2 !== null ? `${formatNumber(k.luasTerdampakM2, 2)} m²` : "Tidak diisi")}
          {row("Korban", `${k.korbanLuka} luka, ${k.korbanMeninggal} meninggal`)}
          {row("Aset diselamatkan", k.nilaiAsetDiselamatkan !== null ? formatRupiah(k.nilaiAsetDiselamatkan) : "-")}
          {row("Penilai", k.penilai || "-")}
          {k.ditutupPada ? row("Ditutup", new Date(k.ditutupPada).toLocaleString("id-ID")) : null}
        </dl>
      </Card>

      <ResultView components={k.komponen} assessment={assessment} taksirCepat={k.taksirCepat} />

      {finals.length > 0 ? (
        <Card className="space-y-3">
          <h2 className="text-xl font-semibold">Nilai final tervalidasi</h2>
          <ul className="space-y-2">
            {finals.map((c) => (
              <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-background p-3">
                <span>
                  <span className="font-medium">{KATEGORI_LABEL[c.kategori]}</span>
                  <span className="block text-sm text-muted">
                    {c.validatorNama} · {c.tanggalValidasi ? new Date(c.tanggalValidasi).toLocaleDateString("id-ID") : ""}
                    {c.alasanRevisi ? ` · revisi: ${c.alasanRevisi}` : ""}
                  </span>
                </span>
                <span className="tabular-nums font-semibold">{formatRupiah(c.nilaiFinal as number)}</span>
              </li>
            ))}
          </ul>
          <p className="tabular-nums">Total nilai final: <span className="font-semibold">{formatRupiah(totalFinal)}</span></p>
        </Card>
      ) : null}

      {can(actor.role, "validasi.tinjau") ? <ReviewPanel k={k} reference={reference} actor={actor} /> : null}

      {komentar && komentar.length > 0 ? (
        <Card className="space-y-2">
          <h2 className="text-xl font-semibold">Catatan</h2>
          <ul className="space-y-2">
            {komentar.map((c) => (
              <li key={c.id} className="rounded-lg bg-background p-3">
                <p className="text-sm text-muted">{c.penulisNama} · {new Date(c.waktu).toLocaleString("id-ID")}</p>
                <p>{c.isi}</p>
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
                await deleteDraft(k.id, actor);
                router.push("/kejadian");
              }
            }}
          >
            Hapus draf
          </Button>
        ) : null}
        <Button
          variant="secondary" disabled={pdfBusy}
          onClick={async () => {
            setPdfBusy(true);
            try { await downloadReport(k); } finally { setPdfBusy(false); }
          }}
        >
          {pdfBusy ? "Menyusun PDF…" : "Unduh laporan PDF"}
        </Button>
        <Link href="/kejadian" className={buttonClass("ghost")}>Kembali ke daftar</Link>
      </div>
    </div>
  );
}
