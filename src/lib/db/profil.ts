"use client";

import { useEffect, useState } from "react";
import { clearSession, setSession, type Session } from "../auth/session";
import { type ProfilData, type ProfilRecord, type StatusKepegawaian } from "../profil/schema";
import { signOut, supabaseBrowser, supabaseConfigured } from "../supabase/client";

export interface ProfilView extends ProfilRecord {
  email: string | null;
  /** Displayable photo URL (signed URL for real accounts, data URL for demo accounts), or null. */
  fotoUrl: string | null;
  createdAt: string | null;
}

const AVATAR_BUCKET = "avatar";
const SIGNED_URL_SECONDS = 60 * 60;
const CHANGED_EVENT = "ashledger:profil";

const isRemote = (s: Session) => supabaseConfigured && !s.demo;

// ---------------------------------------------------------------- demo (local) store
interface DemoStore extends ProfilRecord {
  foto: string | null;
}
const demoKey = (userId: string) => `ashledger.profil.${userId}`;

function readDemo(s: Session): DemoStore {
  const fallback: DemoStore = {
    nama: s.nama,
    nip: null,
    jabatan: null,
    pangkat_golongan: null,
    status_kepegawaian: null,
    unit_kerja: null,
    telepon: null,
    foto: null,
  };
  try {
    const text = localStorage.getItem(demoKey(s.userId));
    return text ? { ...fallback, ...(JSON.parse(text) as Partial<DemoStore>) } : fallback;
  } catch {
    return fallback;
  }
}

function writeDemo(s: Session, value: DemoStore) {
  localStorage.setItem(demoKey(s.userId), JSON.stringify(value));
}

function announce() {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

// ---------------------------------------------------------------- shared helpers
async function signedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabaseBrowser().storage.from(AVATAR_BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  return error ? null : data.signedUrl;
}

export async function loadProfil(s: Session): Promise<ProfilView> {
  if (!isRemote(s)) {
    const d = readDemo(s);
    return { ...d, nama: d.nama || s.nama, email: `${s.userId}@demo.local`, fotoUrl: d.foto, createdAt: null };
  }
  const sb = supabaseBrowser();
  const { data, error } = await sb
    .from("profiles")
    .select("nama, nip, jabatan, pangkat_golongan, status_kepegawaian, unit_kerja, telepon, foto_path, created_at")
    .eq("id", s.userId)
    .single();
  if (error || !data) throw new Error(error?.message ?? "Profil tidak ditemukan.");
  const { data: auth } = await sb.auth.getUser();
  return {
    nama: data.nama || s.nama,
    nip: data.nip,
    jabatan: data.jabatan,
    pangkat_golongan: data.pangkat_golongan,
    status_kepegawaian: data.status_kepegawaian as StatusKepegawaian | null,
    unit_kerja: data.unit_kerja,
    telepon: data.telepon,
    email: auth.user?.email ?? null,
    fotoUrl: await signedUrl(data.foto_path),
    createdAt: data.created_at,
  };
}

export async function saveProfil(s: Session, data: ProfilData): Promise<void> {
  if (!isRemote(s)) {
    writeDemo(s, { ...readDemo(s), ...data });
  } else {
    const { error } = await supabaseBrowser().rpc("set_profil_saya", {
      p_nama: data.nama,
      p_nip: data.nip ?? "",
      p_jabatan: data.jabatan ?? "",
      p_pangkat_golongan: data.pangkat_golongan ?? "",
      p_status_kepegawaian: data.status_kepegawaian ?? "",
      p_unit_kerja: data.unit_kerja ?? "",
      p_telepon: data.telepon ?? "",
    });
    if (error) throw new Error(error.message);
  }
  if (data.nama !== s.nama) setSession({ ...s, nama: data.nama });
  announce();
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Foto tidak dapat dibaca."));
    r.readAsDataURL(blob);
  });
}

/** Stores an already resized square photo. */
export async function saveFoto(s: Session, blob: Blob): Promise<void> {
  if (!isRemote(s)) {
    writeDemo(s, { ...readDemo(s), foto: await blobToDataUrl(blob) });
    announce();
    return;
  }
  const sb = supabaseBrowser();
  const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
  const path = `${s.userId}/${Date.now()}.${ext}`;
  const { error: upErr } = await sb.storage.from(AVATAR_BUCKET).upload(path, blob, { contentType: blob.type });
  if (upErr) throw new Error(upErr.message);
  const { data: old, error } = await sb.rpc("set_foto_profil", { p_path: path });
  if (error) {
    await sb.storage.from(AVATAR_BUCKET).remove([path]);
    throw new Error(error.message);
  }
  if (typeof old === "string" && old) await sb.storage.from(AVATAR_BUCKET).remove([old]);
  announce();
}

export async function removeFoto(s: Session): Promise<void> {
  if (!isRemote(s)) {
    writeDemo(s, { ...readDemo(s), foto: null });
    announce();
    return;
  }
  const sb = supabaseBrowser();
  const { data: old, error } = await sb.rpc("set_foto_profil", { p_path: null });
  if (error) throw new Error(error.message);
  if (typeof old === "string" && old) await sb.storage.from(AVATAR_BUCKET).remove([old]);
  announce();
}

/** Deactivates the account (see the migration for why it is not a hard delete) and signs the user out. */
export async function deactivateAccount(s: Session): Promise<void> {
  if (!isRemote(s)) {
    localStorage.removeItem(demoKey(s.userId));
  } else {
    const sb = supabaseBrowser();
    const { data: old, error } = await sb.rpc("nonaktifkan_akun_saya");
    if (error) throw new Error(error.message);
    if (typeof old === "string" && old) await sb.storage.from(AVATAR_BUCKET).remove([old]);
    await signOut();
  }
  clearSession();
}

/** Resizes and center-crops an image file to a small square. Prefers WebP, falls back to JPEG. */
export async function resizeAvatar(file: File, size = 256): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Peramban tidak mendukung pengolahan gambar.");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.85));
  const blob = (await toBlob("image/webp")) ?? (await toBlob("image/jpeg"));
  if (!blob) throw new Error("Foto tidak dapat diproses.");
  return blob;
}

/** Photo URL for the signed-in user, refreshed when the profile changes. Null until loaded or when there is no photo. */
export function useMyAvatar(session: Session | null): string | null {
  const [state, setState] = useState<{ userId: string; url: string | null } | null>(null);
  const [tick, setTick] = useState(0);
  const userId = session?.userId;
  const demo = session?.demo;

  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(CHANGED_EVENT, on);
    return () => window.removeEventListener(CHANGED_EVENT, on);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void loadProfil({ userId, nama: "", role: "petugas", demo: demo === true })
      .then((p) => active && setState({ userId, url: p.fotoUrl }))
      .catch(() => active && setState({ userId, url: null }));
    return () => {
      active = false;
    };
  }, [userId, demo, tick]);

  return state && state.userId === userId ? state.url : null;
}
