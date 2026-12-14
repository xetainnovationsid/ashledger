"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/user-avatar";
import { Alert, Badge, Button, Card, CardHeader, Field, inputClass, selectClass } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { deactivateAccount, loadProfil, removeFoto, resizeAvatar, saveFoto, saveProfil, type ProfilView } from "@/lib/db/profil";
import {
  EMPTY_PROFIL_FORM,
  parseProfil,
  profilToForm,
  STATUS_KEPEGAWAIAN,
  STATUS_KEPEGAWAIAN_LABEL,
  type ProfilForm,
} from "@/lib/profil/schema";

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const CONFIRM_WORD = "NONAKTIFKAN";

function friendlyError(message: string): string {
  if (/does not exist|could not find the function|schema cache/i.test(message)) {
    return "Database belum diperbarui untuk fitur profil. Minta System Admin menjalankan migration 20261210000400_profil_pengguna.sql di Supabase, lalu muat ulang halaman ini.";
  }
  if (message.includes("system_admin_terakhir")) return "Anda satu-satunya Pimpinan/System Admin aktif. Tunjuk pengguna lain terlebih dahulu sebelum menonaktifkan akun ini.";
  if (message.includes("nama_wajib")) return "Nama tidak boleh kosong.";
  if (message.includes("nama_terlalu_panjang")) return "Nama maksimal 120 karakter.";
  if (message.includes("pengguna_tidak_ditemukan")) return "Akun tidak ditemukan atau sudah dinonaktifkan.";
  if (message.includes("belum_masuk")) return "Sesi berakhir. Masuk kembali lalu coba lagi.";
  if (message.includes("Failed to fetch") || message.includes("NetworkError")) return "Tidak ada koneksi. Perubahan profil memerlukan jaringan.";
  return message;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(iso));
}

export function ProfilManager() {
  const router = useRouter();
  const { session } = useSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<ProfilView | null>(null);
  const [form, setForm] = useState<ProfilForm>(() => ({
    ...EMPTY_PROFIL_FORM,
    nama: session?.nama ?? "",
  }));
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProfilForm, string>>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<"simpan" | "foto" | "nonaktif" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const userId = session?.userId;
  const demo = session?.demo;
  const sessionNama = session?.nama ?? "";

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const v = await loadProfil({ userId, nama: sessionNama, role: "petugas", demo: demo === true });
      setView(v);
      setForm(profilToForm(v));
      setLoadError(null);
    } catch (e) {
      setLoadError(friendlyError(e instanceof Error ? e.message : "Profil belum dapat dimuat."));
    }
  }, [userId, demo, sessionNama]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadProfil({ userId, nama: sessionNama, role: "petugas", demo: demo === true })
      .then((v) => {
        if (!active) return;
        setView(v);
        setForm(profilToForm(v));
        setLoadError(null);
      })
      .catch((e) => {
        if (active) setLoadError(friendlyError(e instanceof Error ? e.message : "Profil belum dapat dimuat."));
      });
    return () => {
      active = false;
    };
  }, [userId, demo, sessionNama]);

  if (!session) return null;

  const set = (key: keyof ProfilForm) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    setError(null);
    setNotice(null);
    const parsed = parseProfil(form);
    if (!parsed.ok) {
      setFieldErrors(parsed.errors);
      return;
    }
    setFieldErrors({});
    setBusy("simpan");
    try {
      await saveProfil(session, parsed.data);
      await reload();
      setNotice("Profil disimpan.");
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : "Profil belum dapat disimpan."));
    } finally {
      setBusy(null);
    }
  };

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    if (!file.type.startsWith("image/")) {
      setError("Pilih berkas gambar (JPG, PNG, atau WebP).");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError("Ukuran foto maksimal 8 MB.");
      return;
    }
    setBusy("foto");
    try {
      await saveFoto(session, await resizeAvatar(file));
      await reload();
      setNotice("Foto profil diperbarui.");
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : "Foto belum dapat disimpan."));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    setError(null);
    setNotice(null);
    setBusy("foto");
    try {
      await removeFoto(session);
      await reload();
      setNotice("Foto profil dihapus.");
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : "Foto belum dapat dihapus."));
    } finally {
      setBusy(null);
    }
  };

  const handleDeactivate = async () => {
    setError(null);
    setBusy("nonaktif");
    try {
      await deactivateAccount(session);
      router.push("/masuk");
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : "Akun belum dapat dinonaktifkan."));
      setBusy(null);
    }
  };

  const nama = view?.nama || session.nama;

  return (
    <div className="space-y-6">
      {loadError ? <Alert tone="notice" title="Profil belum dapat dimuat">{loadError}</Alert> : null}
      {error ? <Alert tone="notice" title="Belum berhasil">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {session.demo ? (
        <Alert tone="info">
          Anda masuk dengan akun demo. Data profil hanya disimpan di perangkat ini dan tidak dikirim ke server.
        </Alert>
      ) : null}

      <Card className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <UserAvatar nama={nama} url={view?.fotoUrl} size="xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-2xl font-semibold tracking-[-0.02em]">{nama}</h2>
            <Badge tone="info">{ROLE_LABEL[session.role]}</Badge>
          </div>
          <p className="text-sm text-muted">
            {[view?.jabatan, view?.unit_kerja].filter(Boolean).join(" · ") || "Jabatan dan unit kerja belum diisi"}
          </p>
          <p className="text-sm text-muted">
            {view?.email ?? "—"} · Bergabung {formatDate(view?.createdAt ?? null)}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <input
              ref={fileRef}
              id="foto-profil"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => void handlePhoto(e.target.files?.[0])}
            />
            <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => fileRef.current?.click()}>
              <Camera className="size-4" aria-hidden="true" />
              {view?.fotoUrl ? "Ganti foto" : "Unggah foto"}
            </Button>
            {view?.fotoUrl ? (
              <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => void handleRemovePhoto()}>
                <Trash2 className="size-4" aria-hidden="true" />
                Hapus foto
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      <Card className="space-y-6">
        <CardHeader
          eyebrow="Data diri"
          title="Informasi kepegawaian"
          description="Dipakai sebagai identitas Anda pada penilaian, validasi, dan riwayat perubahan. Kolom selain nama boleh dikosongkan."
        />
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Nama lengkap" htmlFor="p-nama" required error={fieldErrors.nama}>
            <input id="p-nama" className={inputClass} value={view ? form.nama : form.nama || session.nama} onChange={set("nama")} autoComplete="name" />
          </Field>
          <Field label="Email" htmlFor="p-email" description="Alamat email tidak dapat diubah dari sini.">
            <input id="p-email" className={inputClass} value={view?.email ?? ""} readOnly disabled />
          </Field>
          <Field label="NIP" htmlFor="p-nip" error={fieldErrors.nip} hint="18 angka, tanpa tanda baca.">
            <input id="p-nip" inputMode="numeric" className={inputClass} value={form.nip} onChange={set("nip")} />
          </Field>
          <Field label="Status kepegawaian" htmlFor="p-status" error={fieldErrors.status_kepegawaian}>
            <select id="p-status" className={selectClass} value={form.status_kepegawaian} onChange={set("status_kepegawaian")}>
              <option value="">Belum diisi</option>
              {STATUS_KEPEGAWAIAN.map((s) => (
                <option key={s} value={s}>{STATUS_KEPEGAWAIAN_LABEL[s]}</option>
              ))}
            </select>
          </Field>
          <Field label="Jabatan" htmlFor="p-jabatan" error={fieldErrors.jabatan} hint="Contoh: Kepala Bidang Pencegahan dan Kesiapsiagaan.">
            <input id="p-jabatan" className={inputClass} value={form.jabatan} onChange={set("jabatan")} />
          </Field>
          <Field label="Pangkat/golongan" htmlFor="p-pangkat" error={fieldErrors.pangkat_golongan} hint="Contoh: Penata Muda (III/a).">
            <input id="p-pangkat" className={inputClass} value={form.pangkat_golongan} onChange={set("pangkat_golongan")} />
          </Field>
          <Field label="Bidang/unit kerja" htmlFor="p-unit" error={fieldErrors.unit_kerja} hint="Bidang, seksi, atau divisi tempat Anda bertugas.">
            <input id="p-unit" className={inputClass} value={form.unit_kerja} onChange={set("unit_kerja")} />
          </Field>
          <Field label="Nomor telepon" htmlFor="p-telepon" error={fieldErrors.telepon}>
            <input id="p-telepon" type="tel" inputMode="tel" className={inputClass} value={form.telepon} onChange={set("telepon")} autoComplete="tel" />
          </Field>
          <Field
            label="Peran di aplikasi"
            htmlFor="p-peran"
            description="Peran hanya dapat diubah oleh Pimpinan atau System Admin lain."
          >
            <input id="p-peran" className={inputClass} value={ROLE_LABEL[session.role]} readOnly disabled />
          </Field>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy !== null} onClick={() => void handleSave()}>
            {busy === "simpan" ? "Menyimpan…" : "Simpan perubahan"}
          </Button>
          <Button
            variant="secondary"
            disabled={busy !== null || !view}
            onClick={() => {
              if (view) setForm(profilToForm(view));
              setFieldErrors({});
              setError(null);
              setNotice(null);
            }}
          >
            Kembalikan
          </Button>
        </div>
      </Card>

      <Card className="space-y-5">
        <CardHeader
          eyebrow="Akun"
          title="Nonaktifkan akun"
          description="Akun tidak dihapus permanen agar riwayat penilaian dan validasi tetap dapat ditelusuri. Data diri, foto, dan peran Anda dibersihkan, lalu akun tidak dapat masuk lagi. Pengaktifan kembali dilakukan oleh System Admin."
        />
        {confirming ? (
          <div className="space-y-4">
            <Field label={`Ketik ${CONFIRM_WORD} untuk melanjutkan`} htmlFor="p-konfirmasi">
              <input id="p-konfirmasi" className={inputClass} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
            </Field>
            <div className="flex flex-wrap gap-3">
              <Button variant="danger" disabled={busy !== null || confirmText.trim() !== CONFIRM_WORD} onClick={() => void handleDeactivate()}>
                {busy === "nonaktif" ? "Memproses…" : "Nonaktifkan akun saya"}
              </Button>
              <Button
                variant="secondary"
                disabled={busy !== null}
                onClick={() => {
                  setConfirming(false);
                  setConfirmText("");
                }}
              >
                Batal
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="danger-outline" onClick={() => setConfirming(true)}>Nonaktifkan akun…</Button>
        )}
      </Card>
    </div>
  );
}
