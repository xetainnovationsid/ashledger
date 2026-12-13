"use client";

import { useState } from "react";
import { Button, Card, CardHeader, Field, inputClass, selectClass } from "@/components/ui";
import { DatePicker, TimePicker } from "@/components/ui/date-time-picker";
import { jenisLabel, penyebabLabel } from "@/lib/labels";
import { JENIS_OBJEK, PENYEBAB, type FieldWajib } from "@/lib/schemas/kejadian";
import { NumberInput } from "./number-input";
import type { StepProps } from "./types";

// The 31 kecamatan of Kota Surabaya, offered as suggestions (free text is still accepted).
const KECAMATAN = [
  "Asemrowo", "Benowo", "Bubutan", "Bulak", "Dukuh Pakis", "Gayungan", "Genteng", "Gubeng", "Gunung Anyar",
  "Jambangan", "Karangpilang", "Kenjeran", "Krembangan", "Lakarsantri", "Mulyorejo", "Pabean Cantian", "Pakal",
  "Rungkut", "Sambikerep", "Sawahan", "Semampir", "Simokerto", "Sukolilo", "Sukomanunggal", "Tambaksari",
  "Tandes", "Tegalsari", "Tenggilis Mejoyo", "Wiyung", "Wonocolo", "Wonokromo",
];

const FIELD_LABEL: Record<FieldWajib, string> = {
  jam: "jam kejadian", lat: "lintang", lng: "bujur", luasTerdampakM2: "luas terdampak", penyebab: "penyebab",
};

export function StepKejadian({ k, update, errors = {} }: StepProps) {
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const isBlank = (f: FieldWajib) => k[f] === null || k[f] === "";
  const setReason = (f: FieldWajib, v: string) => update({ kolomTidakDiisi: { ...k.kolomTidakDiisi, [f]: v } });
  /** Red only while the field is blank AND no reason is recorded; a recorded reason is a valid decision. */
  const gap = (f: FieldWajib) =>
    isBlank(f) && (k.kolomTidakDiisi[f] ?? "").trim() === "" ? "Isi, atau tulis alasan mengapa belum dapat diisi (kolom di bawah)." : undefined;

  function locate() {
    setLocError(null);
    if (!("geolocation" in navigator)) return setLocError("Perangkat ini tidak mendukung penentuan lokasi.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        update({ lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) });
        setLocating(false);
      },
      () => {
        setLocError("Lokasi belum dapat ditentukan. Isi koordinat secara manual, atau catat alasannya.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  /** When a required field is blank the officer records why; a gap is a decision, not a silent omission. */
  const reason = (f: FieldWajib) =>
    isBlank(f) ? (
      <div className="mt-2">
        <label htmlFor={`alasan-${f}`} className="text-sm text-muted">Belum terisi. Alasan ({FIELD_LABEL[f]} tidak diisi):</label>
        <input
          id={`alasan-${f}`} className={inputClass} value={k.kolomTidakDiisi[f] ?? ""}
          placeholder="Contoh: saksi tidak dapat memastikan"
          onChange={(e) => setReason(f, e.target.value)}
        />
      </div>
    ) : null;

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <CardHeader eyebrow="Langkah 1 · Lokasi" title="Waktu dan tempat" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tanggal kejadian" htmlFor="tanggal" need="wajib" error={errors.tanggal}>
            <DatePicker id="tanggal" value={k.tanggal} onChange={(v) => update({ tanggal: v })} />
          </Field>
          <div>
            <Field label="Jam kejadian" htmlFor="jam" need="wajib_tutup" error={errors.jam ?? gap("jam")} hint="Isi perkiraan terbaik dari saksi atau laporan. Jika tidak diketahui, kosongkan dan catat alasannya.">
              <TimePicker id="jam" value={k.jam ?? ""} onChange={(v) => update({ jam: v || null })} />
            </Field>
            {reason("jam")}
          </div>
        </div>
        <Field label="Alamat" htmlFor="alamat" need="opsional">
          <input id="alamat" className={inputClass} value={k.alamat} onChange={(e) => update({ alamat: e.target.value })} />
        </Field>
        <Field label="Kecamatan" htmlFor="kecamatan" need="opsional">
          <input id="kecamatan" list="daftar-kecamatan" className={inputClass} value={k.kecamatan} onChange={(e) => update({ kecamatan: e.target.value })} />
          <datalist id="daftar-kecamatan">{KECAMATAN.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Field label="Lintang (lat)" htmlFor="lat" need="wajib_tutup" error={errors.lat ?? gap("lat")}>
                <NumberInput id="lat" allowNegative value={k.lat} onChange={(v) => update({ lat: v })} placeholder="-7.2575" />
              </Field>
              {reason("lat")}
            </div>
            <div>
              <Field label="Bujur (lng)" htmlFor="lng" need="wajib_tutup" error={errors.lng ?? gap("lng")}>
                <NumberInput id="lng" allowNegative value={k.lng} onChange={(v) => update({ lng: v })} placeholder="112.7521" />
              </Field>
              {reason("lng")}
            </div>
          </div>
          <div className="mt-3">
            <Button variant="secondary" onClick={locate} disabled={locating}>
              {locating ? "Menentukan lokasi…" : "Gunakan lokasi saat ini"}
            </Button>
            {locError ? <p role="alert" className="mt-2 text-sm text-notice-fg">{locError}</p> : null}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <CardHeader eyebrow="Langkah 1 · Kejadian" title="Objek dan penyebab" />
        <Field label="Jenis objek" htmlFor="jenis" need="wajib" error={errors.jenisObjek}>
          <select
            id="jenis" className={selectClass} value={k.jenisObjek}
            onChange={(e) => update({ jenisObjek: e.target.value as typeof k.jenisObjek })}
          >
            {JENIS_OBJEK.map((j) => <option key={j} value={j}>{jenisLabel(j)}</option>)}
          </select>
        </Field>
        <div>
          <Field label="Penyebab" htmlFor="penyebab" need="wajib_tutup" error={gap("penyebab")} hint="Pilih “Dalam penyelidikan” bila penyebab belum dapat ditentukan. Pembaruan dilakukan setelah penyelidikan selesai.">
            <select
              id="penyebab" className={selectClass} value={k.penyebab ?? ""}
              onChange={(e) => update({ penyebab: (e.target.value || null) as typeof k.penyebab })}
            >
              <option value="">Belum dipilih</option>
              {PENYEBAB.map((p) => <option key={p} value={p}>{penyebabLabel(p)}</option>)}
            </select>
          </Field>
          {reason("penyebab")}
        </div>
        <div>
          <Field label="Luas terdampak" htmlFor="luas" need="wajib_tutup" error={errors.luasTerdampakM2 ?? gap("luasTerdampakM2")} hint="Perkirakan dari panjang × lebar bagian yang terdampak, bukan seluruh persil. Contoh: 8 m × 10 m = 80 m².">
            <NumberInput id="luas" value={k.luasTerdampakM2} onChange={(v) => update({ luasTerdampakM2: v })} suffix="m²" />
          </Field>
          {reason("luasTerdampakM2")}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Korban luka" htmlFor="luka" need="opsional" error={errors.korbanLuka}>
            <NumberInput id="luka" integer value={k.korbanLuka} onChange={(v) => update({ korbanLuka: v ?? 0 })} suffix="orang" />
          </Field>
          <Field label="Korban meninggal dunia" htmlFor="meninggal" need="opsional" error={errors.korbanMeninggal}>
            <NumberInput id="meninggal" integer value={k.korbanMeninggal} onChange={(v) => update({ korbanMeninggal: v ?? 0 })} suffix="orang" />
          </Field>
        </div>
      </Card>

      <Card className="space-y-4">
        <CardHeader eyebrow="Langkah 1 · Penilai" title="Petugas dan mode penilaian" />
        <Field label="Petugas penilai" htmlFor="penilai" hint="Diambil dari akun yang sedang masuk dan dicatat sebagai penilai pada setiap nilai.">
          <input id="penilai" className={inputClass} value={k.penilai} readOnly />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/80 bg-background/60 p-3.5 transition-colors hover:border-foreground/35">
          <input type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" checked={k.taksirCepat} onChange={(e) => update({ taksirCepat: e.target.checked })} />
          <span>
            <span className="block font-medium">Taksir cepat di lokasi</span>
            <span className="block text-sm text-muted">
              Untuk perkiraan awal saat data belum lengkap. Basis dicatat sebagai “taksiran cepat” dan nilainya wajib
              ditinjau validator sebelum menjadi nilai final.
            </span>
          </span>
        </label>
      </Card>
    </div>
  );
}
