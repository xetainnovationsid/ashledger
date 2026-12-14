"use client";

import { useState } from "react";
import { Button, Card, CardHeader, Field, inputClass } from "@/components/ui";
import { DatePicker, TimePicker } from "@/components/ui/date-time-picker";
import { SelectMenu } from "@/components/ui/select-menu";
import { KECAMATAN } from "@/lib/kecamatan";
import { withAutoLand } from "@/lib/auto-land";
import { newId } from "@/lib/db/local";
import { requestPlace } from "@/lib/geocode-client";
import { kelurahanOf } from "@/lib/land-reference";
import { jenisLabel, penyebabLabel } from "@/lib/labels";
import { JENIS_OBJEK, PENYEBAB, type FieldWajib } from "@/lib/schemas/kejadian";
import { IsianAi } from "./isian-ai";
import { NumberInput } from "./number-input";
import type { StepProps } from "./types";

const FIELD_LABEL: Record<FieldWajib, string> = {
  jam: "jam kejadian", lat: "lintang", lng: "bujur", luasTerdampakM2: "luas terdampak", penyebab: "penyebab",
};

export function StepKejadian({ k, update, errors = {} }: StepProps) {
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  /** What the address lookup could not fill, shown calmly beside the button. */
  const [locNote, setLocNote] = useState<string | null>(null);
  /** Choosing the location of a building incident also adds the Lahan component (see withAutoLand). */
  const change = (patch: Partial<typeof k>) => update(withAutoLand(k, patch, newId));

  const isBlank = (f: FieldWajib) => k[f] === null || k[f] === "";
  const setReason = (f: FieldWajib, v: string) => update({ kolomTidakDiisi: { ...k.kolomTidakDiisi, [f]: v } });
  /** Red only while the field is blank AND no reason is recorded; a recorded reason is a valid decision. */
  const gap = (f: FieldWajib) =>
    isBlank(f) && (k.kolomTidakDiisi[f] ?? "").trim() === "" ? "Isi, atau tulis alasan mengapa belum dapat diisi (kolom di bawah)." : undefined;

  function locate() {
    setLocError(null);
    setLocNote(null);
    if (!("geolocation" in navigator)) return setLocError("Perangkat ini tidak mendukung penentuan lokasi.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const lat = Number(p.coords.latitude.toFixed(6));
        const lng = Number(p.coords.longitude.toFixed(6));
        update({ lat, lng });
        // Fill the address from the coordinate. A failure never loses the coordinate; the officer fills the place by hand.
        try {
          const place = await requestPlace(lat, lng);
          const found: Partial<typeof k> = {};
          if (place.kecamatan) {
            found.kecamatan = place.kecamatan;
            found.kelurahan = place.kelurahan;
          }
          if (place.alamat && !k.alamat.trim()) found.alamat = place.alamat;
          change({ lat, lng, ...found });
          if (!place.kecamatan) setLocNote("Koordinat terisi, tetapi kecamatan dan kelurahan belum dapat dikenali. Pilih secara manual.");
          else if (!place.kelurahan) setLocNote("Kecamatan terisi. Kelurahan belum dapat dikenali, pilih secara manual.");
        } catch (e) {
          setLocNote(`${e instanceof Error ? e.message : "Alamat belum dapat diisi otomatis."} Koordinat sudah terisi; pilih kecamatan dan kelurahan secara manual.`);
        }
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
      <IsianAi k={k} update={update} />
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
        <Field label="Kecamatan" htmlFor="kecamatan" need="wajib" error={errors.kecamatan}>
          <SelectMenu
            id="kecamatan" value={k.kecamatan}
            onChange={(v) => change({ kecamatan: v, kelurahan: kelurahanOf(v).includes(k.kelurahan) ? k.kelurahan : "" })}
            options={KECAMATAN.map((c) => ({ value: c, label: c }))}
            placeholder="Pilih kecamatan" searchPlaceholder="Cari kecamatan" clearLabel="Kosongkan" searchable allowCustom
          />
        </Field>
        <Field label="Kelurahan" htmlFor="kelurahan" need="wajib" error={errors.kelurahan} hint="Dipakai untuk menampilkan harga tanah referensi pada penilaian lahan.">
          <SelectMenu
            id="kelurahan" value={k.kelurahan} onChange={(v) => change({ kelurahan: v })}
            options={kelurahanOf(k.kecamatan).map((c) => ({ value: c, label: c }))}
            placeholder={k.kecamatan.trim() ? "Pilih kelurahan" : "Pilih kecamatan dahulu"} searchPlaceholder="Cari kelurahan"
            clearLabel="Kosongkan" searchable allowCustom disabled={!k.kecamatan.trim()}
          />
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
            <p className="mt-2 text-sm text-muted">Mengisi koordinat, alamat, kecamatan, dan kelurahan dari lokasi perangkat. Periksa hasilnya sebelum lanjut.</p>
            {locNote ? <p role="status" className="mt-2 text-sm text-notice-fg">{locNote}</p> : null}
            {locError ? <p role="alert" className="mt-2 text-sm text-notice-fg">{locError}</p> : null}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <CardHeader eyebrow="Langkah 1 · Kejadian" title="Objek dan penyebab" />
        <Field label="Jenis objek" htmlFor="jenis" need="wajib" error={errors.jenisObjek}>
          <SelectMenu
            id="jenis" value={k.jenisObjek} onChange={(v) => change({ jenisObjek: v as typeof k.jenisObjek })}
            options={JENIS_OBJEK.map((j) => ({ value: j, label: jenisLabel(j) }))} placeholder="Pilih jenis objek"
          />
        </Field>
        <div>
          <Field label="Penyebab" htmlFor="penyebab" need="wajib_tutup" error={gap("penyebab")} hint="Pilih “Dalam penyelidikan” bila penyebab belum dapat ditentukan. Pembaruan dilakukan setelah penyelidikan selesai.">
            <SelectMenu
              id="penyebab" value={k.penyebab ?? ""} onChange={(v) => update({ penyebab: (v || null) as typeof k.penyebab })}
              options={PENYEBAB.map((p) => ({ value: p, label: penyebabLabel(p) }))}
              placeholder="Belum dipilih" clearLabel="Belum dipilih"
            />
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
