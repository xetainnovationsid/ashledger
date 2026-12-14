"use client";

import { Reveal } from "@/components/motion";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { buildingValueBefore, calcBuilding } from "@/lib/calc/building";
import { calcContents, contentsValueBefore } from "@/lib/calc/contents";
import { addRanges } from "@/lib/calc/range";
import { damageRange, depresiasiBpForAge, TINGKAT_ORDER, type ReferenceData } from "@/lib/calc/reference";
import { selamatOf } from "@/lib/calc/summary";
import { useActiveReference } from "@/lib/db/hooks";
import { BASIS_HINT, BASIS_LABEL, jenisLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { TINGKAT_LABEL } from "@/components/damage-picker";
import { Formula } from "@/components/formula";

const pct = (bp: number) => `${(bp / 100).toLocaleString("id-ID")}%`;

const SECTIONS = [
  { id: "prinsip", label: "Prinsip" },
  { id: "rumus", label: "Rumus" },
  { id: "contoh", label: "Contoh" },
  { id: "lahan", label: "Lahan" },
  { id: "referensi", label: "Data Referensi" },
  { id: "basis", label: "Basis Penilaian" },
  { id: "alur", label: "Alur & Batasan" },
  { id: "sistem", label: "Data & Sistem" },
] as const;

function StatusBadge({ s }: { s: "perlu_divalidasi" | "tervalidasi" }) {
  return (
    <Badge tone={s === "tervalidasi" ? "success" : "notice"}>
      {s === "tervalidasi" ? "Tervalidasi · lingkup bangunan" : "Perlu divalidasi DPKP"}
    </Badge>
  );
}

type Range3 = { min: number; tengah: number; max: number };

// LaTeX helpers for KaTeX. Numbers are wrapped in \text{} so they keep Indonesian separators and no math spacing.
const idn = (n: number) => `\\text{${n.toLocaleString("id-ID")}}`;
const rpTex = (n: number) => `\\text{Rp}\\,${idn(n)}`;
const pctTex = (bp: number) => `\\text{${(bp / 100).toLocaleString("id-ID")}}\\%`;
const rangePctTex = (r: Range3) => `${pctTex(r.min)} \\;/\\; ${pctTex(r.tengah)} \\;/\\; ${pctTex(r.max)}`;
const rangeRpTex = (r: Range3) => `${rpTex(r.min)} \\;/\\; ${rpTex(r.tengah)} \\;/\\; ${rpTex(r.max)}`;

/** Worked examples use invented inputs; every rate comes from the active reference data and the same calc modules the app uses. */
function Examples({ reference }: { reference: ReferenceData }) {
  const kelas = reference.hargaSatuan[0];
  const umur = 10;
  const dep = depresiasiBpForAge(reference, umur);
  if (!kelas || dep === undefined) return null;
  const luas = 100;
  const jumlahLemari = 2;
  const nilaiLemari = 1_500_000;
  const bandRingan = damageRange(reference, "ringan");
  const manualBp = Math.round((bandRingan.min + bandRingan.max) / 2 / 100) * 100 + 300; // an example figure inside the band
  const b = calcBuilding({ luasM2: luas, hargaPerM2: kelas.hargaPerM2, kerusakan: damageRange(reference, "ringan"), depresiasiBp: dep });
  const bm = calcBuilding({
    luasM2: luas, hargaPerM2: kelas.hargaPerM2, kerusakan: damageRange(reference, "ringan", manualBp), depresiasiBp: dep, kerusakanManual: true,
  });
  const c = calcContents([{ nama: "Lemari", jumlah: jumlahLemari, nilaiPasarSatuan: nilaiLemari, kerusakan: damageRange(reference, "berat") }]);
  const sebelumBangunan = buildingValueBefore(luas, kelas.hargaPerM2, dep);
  const sebelumIsi = contentsValueBefore([{ jumlah: jumlahLemari, nilaiPasarSatuan: nilaiLemari }]);
  const selamatBangunan = selamatOf(sebelumBangunan, b.nilai);
  const selamatIsi = selamatOf(sebelumIsi, c.nilai);
  const total = addRanges(b.nilai, c.nilai);
  const kerusakanRingan = damageRange(reference, "ringan");
  const kerusakanManual = damageRange(reference, "ringan", manualBp);
  const kerusakanBerat = damageRange(reference, "berat");

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/80 bg-background/85 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">Langkah 1</Badge>
          <p className="font-medium text-foreground">
            Bangunan (masukan contoh: {luas} m², kelas “{kelas.kelas}”, umur {umur} tahun, pita Ringan)
          </p>
        </div>
        <div className="overflow-x-auto border-y border-border/60 py-2.5">
          <Formula display tex={`${idn(luas)}\\,\\text{m}^2 \\times ${rpTex(kelas.hargaPerM2)}/\\text{m}^2 \\times \\text{kerusakan } ${rangePctTex(kerusakanRingan)} \\times \\text{depresiasi } ${pctTex(dep)}`} />
          <Formula display tex={`= ${rangeRpTex(b.nilai)}`} />
        </div>
        <div className="space-y-1.5">
          <p className="text-sm text-muted">Dengan persentase manual {pct(manualBp)} di dalam pita yang sama:</p>
          <div className="overflow-x-auto">
            <Formula display tex={`${idn(luas)}\\,\\text{m}^2 \\times ${rpTex(kelas.hargaPerM2)}/\\text{m}^2 \\times \\text{kerusakan } ${pctTex(kerusakanManual.min)} \\;/\\; ${pctTex(kerusakanManual.tengah)}\\ \\text{(manual)} \\;/\\; ${pctTex(kerusakanManual.max)} \\times \\text{depresiasi } ${pctTex(dep)}`} />
            <Formula display tex={`= ${rangeRpTex(bm.nilai)}`} />
          </div>
          <p className="text-sm text-muted">Minimum dan maksimum tetap batas pita.</p>
          <div className="overflow-x-auto pt-1">
            <Formula display tex={`\\text{nilai sebelum kejadian} = ${rpTex(sebelumBangunan)} \\qquad \\text{aset diselamatkan} = ${rangeRpTex(selamatBangunan)}`} />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border/80 bg-background/85 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">Langkah 2</Badge>
          <p className="font-medium text-foreground">
            Isi bangunan (masukan contoh: {jumlahLemari} lemari, {formatRupiah(nilaiLemari)} per unit, pita Berat)
          </p>
        </div>
        <div className="overflow-x-auto border-y border-border/60 py-2.5">
          <Formula display tex={`${idn(jumlahLemari)} \\times ${rpTex(nilaiLemari)} \\times \\text{kerusakan } ${rangePctTex(kerusakanBerat)}`} />
          <Formula display tex={`= ${rangeRpTex(c.nilai)}`} />
        </div>
        <div className="overflow-x-auto">
          <Formula display tex={`\\text{nilai sebelum kejadian} = ${rpTex(sebelumIsi)} \\qquad \\text{aset diselamatkan} = ${rangeRpTex(selamatIsi)}`} />
        </div>
      </div>

      <div className="rounded-xl border border-primary/60 bg-primary/10 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">Langkah 3</Badge>
          <p className="font-semibold text-foreground">Total (bangunan + isi, dengan persentase bawaan)</p>
        </div>
        <div className="overflow-x-auto">
          <Formula display tex={`\\text{kerugian} = ${rangeRpTex(total)}`} />
          <Formula display tex={`\\text{nilai sebelum kejadian} = ${rpTex(sebelumBangunan + sebelumIsi)}`} />
        </div>
      </div>

      <p className="text-sm leading-relaxed text-muted">
        Urutan angka: minimum / nilai tengah / maksimum. Masukan di atas rekaan untuk contoh; harga, depresiasi, dan
        pita persentase berasal dari versi referensi aktif.
      </p>
    </div>
  );
}

export function MetodologiView() {
  const reference = useActiveReference();
  return (
    <div className="space-y-8">
      <nav aria-label="Daftar bagian metodologi" className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="inline-flex min-h-9 items-center rounded-xl border border-border bg-surface px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:border-primary/50 hover:text-foreground"
          >
            {s.label}
          </a>
        ))}
      </nav>

      <Reveal>
        <Card id="prinsip" className="scroll-mt-24 space-y-4">
          <CardHeader eyebrow="01 · Fondasi" title="Prinsip penilaian" />
          <ol className="space-y-2.5">
            {[
              "Setiap nilai kerugian memuat basis penilaian, nilai awal, nilai final, penilai, validator, dan tanggal validasi.",
              "Hasil selalu berupa rentang (minimum, nilai tengah, maksimum) dengan rincian rumus yang dapat ditelusuri.",
              "Kekosongan adalah keputusan yang tercatat (“tidak ditaksir” beserta alasan), bukan data yang hilang.",
              "Record tidak dapat ditutup sebelum kolom wajib terisi dan nilai final divalidasi oleh orang selain penilai.",
              "Setiap perubahan tercatat: siapa, kapan, nilai lama dan baru, serta versi referensi yang berlaku.",
            ].map((item, idx) => (
              <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-foreground sm:text-base">
                <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-background font-mono text-xs text-primary">
                  {idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </Card>
      </Reveal>

      <Reveal>
        <Card id="rumus" className="scroll-mt-24 space-y-5">
          <CardHeader
            eyebrow="02 · Perhitungan"
            title="Rumus dan penjelasan variabel"
            description="Semua uang dihitung sebagai bilangan bulat rupiah dan pembulatan dilakukan satu kali, di akhir."
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-border/80 bg-background/85 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-foreground">Bangunan</p>
                <Badge tone="neutral">Rumus utama</Badge>
              </div>
              <div className="overflow-x-auto border-y border-border/60 py-2.5">
                <Formula display tex={"\\text{kerugian} = \\text{luas terdampak} \\times \\text{harga satuan per m}^2 \\times \\text{persentase kerusakan} \\times \\text{faktor depresiasi umur}"} />
              </div>
              <p className="text-sm leading-relaxed text-muted">
                Mengalikan luas bagian yang terdampak dengan harga satuan kelas bangunan, pita persentase kerusakan, dan
                faktor depresiasi berdasarkan umur bangunan.
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-border/80 bg-background/85 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-foreground">Isi bangunan, kendaraan, mesin, stok</p>
                <Badge tone="neutral">Rumus utama</Badge>
              </div>
              <div className="overflow-x-auto border-y border-border/60 py-2.5">
                <Formula display tex={"\\text{kerugian} = \\sum \\big(\\text{jumlah item} \\times \\text{nilai pasar per unit} \\times \\text{persentase kerusakan}\\big)"} />
              </div>
              <p className="text-sm leading-relaxed text-muted">
                Menjumlahkan kerugian per jenis barang berdasarkan jumlah unit, nilai pasar saat kejadian, dan pita
                persentase kerusakan masing-masing.
              </p>
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-border/80 bg-background/85 p-4 space-y-3">
            <p className="font-semibold text-foreground">Nilai sebelum kejadian dan aset diselamatkan</p>
            <div className="overflow-x-auto border-y border-border/60 py-2.5 space-y-1">
              <Formula display tex={"\\text{nilai sebelum kejadian} = \\text{luas} \\times \\text{harga satuan} \\times \\text{faktor depresiasi} \\quad (\\text{item: jumlah} \\times \\text{nilai pasar})"} />
              <Formula display tex={"\\text{aset diselamatkan} = \\max\\big(0,\\ \\text{nilai sebelum kejadian} - \\text{kerugian}\\big)"} />
            </div>
            <div className="space-y-1.5 text-sm leading-relaxed text-muted">
              <p>Petugas dapat menggantinya dengan angka dari dokumen atau penilai, dan penggantian itu tercatat.</p>
              <p>Dihitung per komponen. Kerugian terbesar memberi aset diselamatkan terkecil.</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-border/70 bg-background/60 p-4 space-y-2">
              <p className="font-semibold text-foreground">Persentase kerusakan: pita &amp; manual</p>
              <p className="text-sm leading-relaxed text-muted">
                Kerusakan dipilih sebagai pita persentase (tidak ada kerusakan, terdampak, ringan, berat, hancur). Nilai
                tengah pita dipakai bila petugas tidak mengisi persentase sendiri. Bila petugas mengisi persentase di
                dalam pita, persentase itu menjadi nilai tengah, sedangkan batas bawah dan batas atas pita tetap menjadi
                minimum dan maksimum, sehingga hasil tetap berupa rentang. Persentase di luar pita ditolak.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-4 space-y-2">
              <p className="font-semibold text-foreground">Bangunan, isi, dan total</p>
              <p className="text-sm leading-relaxed text-muted">
                Ringkasan memisahkan <strong className="text-foreground">bangunan</strong> dan{" "}
                <strong className="text-foreground">isi</strong> (isi bangunan, mesin, stok), ditambah kelompok lainnya
                (kendaraan, lahan, sampah), masing-masing dengan subtotal.{" "}
                <strong className="text-foreground">Total</strong> berada di bawahnya dan menjumlahkan semua kelompok.
                Komponen yang tidak ditaksir ditampilkan terpisah dengan alasannya dan tidak dihitung sebagai nol.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/60 p-4 space-y-2">
              <p className="font-semibold text-foreground">Kerugian tidak langsung</p>
              <p className="text-sm leading-relaxed text-muted">
                Kerugian tidak langsung (misalnya gangguan usaha) hanya dicatat sebagai keterangan dan{" "}
                <strong className="text-foreground">tidak dihitung</strong> dalam angka atau total mana pun.
              </p>
            </div>
          </div>

          <div id="contoh" className="scroll-mt-24 space-y-3 border-t border-border/80 pt-5">
            <h3 className="text-lg font-semibold text-foreground">Contoh perhitungan berurutan</h3>
            <Examples reference={reference} />
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <Card id="lahan" className="scroll-mt-24 space-y-5">
          <CardHeader
            eyebrow="03 · Lahan"
            title="Harga tanah referensi"
            description="Untuk komponen Lahan, harga per m² diambil dari data tetap per kelurahan agar angkanya tidak berbeda-beda antar petugas."
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-border/80 bg-background/85 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-foreground">Rumus</p>
                <Badge tone="success">Tervalidasi DPKP</Badge>
              </div>
              <div className="overflow-x-auto border-y border-border/60 py-2.5">
                <Formula display tex={"\\text{lahan} = \\text{luas} \\times \\text{harga per m}^2 \\quad (\\text{minimum} = P_{25},\\ \\text{tengah} = \\text{median},\\ \\text{maksimum} = \\max(P_{75},\\ \\text{pasar } P_{90}))"} />
              </div>
              <p className="text-sm leading-relaxed text-muted">
                Persentil dihitung antar blok NJOP dalam satu kelurahan. Harga pasar hanya dapat menaikkan batas atas,
                tidak pernah menurunkannya.
              </p>
            </div>
            <div className="rounded-xl border border-border/80 bg-background/85 p-4 space-y-3">
              <p className="font-semibold text-foreground">Sumber angka</p>
              <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
                <li>
                  <strong className="text-foreground">NJOP bumi 2024</strong> per kelurahan, dari Lampiran I Peraturan
                  Wali Kota Surabaya 1/2024 (153 kelurahan, 31 kecamatan). NJOP adalah nilai pajak, bukan harga pasar,
                  dan belum tentu yang paling baru.
                </li>
                <li>
                  <strong className="text-foreground">Harga pasar per kecamatan</strong>: rentang persentil 10 sampai 90
                  dari harga tawaran tanah (iklan), setelah listing ganda, tidak konsisten, dan di luar Rp 1 juta
                  sampai Rp 100 juta per m² dibuang. Ini harga tawaran, bukan transaksi, dengan sampel kecil per
                  kecamatan.
                </li>
              </ul>
            </div>
          </div>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted sm:text-base">
            <li>
              Petugas memilih <strong className="text-foreground">kecamatan dan kelurahan</strong> di langkah Kejadian
              (keduanya wajib). Untuk objek bangunan, komponen Lahan ditambahkan otomatis begitu kelurahan yang memiliki
              harga referensi dipilih; petugas tetap dapat menghapusnya atau memilih “Tidak ditaksir” beserta alasan.
            </li>
            <li>
              Kartu harga tanah menampilkan NJOP kelurahan, harga pasar kecamatan, dan rentang untuk luas yang diisi.
              Tombol “Pakai nilai tengah” menyalin <strong className="text-foreground">hanya nilai tengah</strong> ke
              daftar item; rentang minimum dan maksimum bersifat informasi. Rumus kerugian tidak berubah.
            </li>
            <li>
              Angka dibundel di aplikasi sehingga tetap tersedia tanpa sinyal. Statusnya tervalidasi DPKP (dokumen rujukan belum dilampirkan) dan{" "}
              <strong className="text-foreground">belum dapat diubah atau diaktifkan oleh admin dari aplikasi</strong>;
              perubahan sementara dilakukan lewat berkas sumber di repositori.
            </li>
            <li>
              Lokasi yang lebih rinci dari kelurahan (misalnya sebuah perumahan) belum tercakup. Catat alasannya bila
              angka kelurahan terasa kurang tepat.
            </li>
          </ul>
        </Card>
      </Reveal>

      <Card id="referensi" className="scroll-mt-24 space-y-6">
        <CardHeader
          eyebrow="04 · Tabel Referensi Aktif"
          title="Data referensi yang sedang berlaku"
          action={<StatusBadge s={reference.versi.status} />}
        />

        {reference.versi.status === "tervalidasi" ? (
          <Alert tone="info" title="Status data referensi">
            Harga satuan, faktor depresiasi, pita kerusakan, dan aturan untuk{" "}
            <strong className="font-semibold">bangunan</strong> telah divalidasi DPKP. Kendaraan dan objek non-bangunan
            belum termasuk lingkup penilaian saat ini, sehingga tidak diwajibkan ditaksir. Harga tanah referensi juga
            telah divalidasi DPKP. Admin dapat mengubah angka per versi. {reference.versi.sumber}
          </Alert>
        ) : (
          <Alert tone="notice" title="Status contoh kerja">
            Angka di bawah adalah <strong className="font-semibold">contoh kerja</strong>, bukan standar atau tarif resmi.
            Admin dapat mengubahnya per versi, dan setiap angka berlabel sumber dan status “perlu divalidasi DPKP” sampai
            diverifikasi. {reference.versi.sumber}
          </Alert>
        )}

        <div className="space-y-2.5">
          <h3 className="text-base font-semibold text-foreground">Pita persentase kerusakan</h3>
          <Table>
            <TableHead>
              <TableRow className="hover:bg-transparent">
                <Th>Tingkat</Th>
                <Th numeric>Minimum</Th>
                <Th numeric>Tengah</Th>
                <Th numeric>Maksimum</Th>
                <Th>Penjelasan</Th>
              </TableRow>
            </TableHead>
            <TableBody>
              {TINGKAT_ORDER.map((t) => {
                const k = reference.kerusakan.find((x) => x.tingkat === t);
                return k ? (
                  <TableRow key={t}>
                    <Td className="font-medium whitespace-nowrap">{TINGKAT_LABEL[t]}</Td>
                    <Td numeric>{pct(k.min)}</Td>
                    <Td numeric className="font-semibold text-primary">{pct(k.tengah)}</Td>
                    <Td numeric>{pct(k.max)}</Td>
                    <Td className="text-sm text-muted">{k.deskripsi}</Td>
                  </TableRow>
                ) : null;
              })}
            </TableBody>
          </Table>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-2.5">
            <h3 className="text-base font-semibold text-foreground">Harga satuan per m²</h3>
            <Table>
              <TableHead>
                <TableRow className="hover:bg-transparent">
                  <Th>Kelas bangunan</Th>
                  <Th numeric>Harga / m²</Th>
                </TableRow>
              </TableHead>
              <TableBody>
                {reference.hargaSatuan.map((h) => (
                  <TableRow key={h.kelas}>
                    <Td className="font-medium">{h.kelas}</Td>
                    <Td numeric>{formatRupiah(h.hargaPerM2)}</Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-base font-semibold text-foreground">Faktor depresiasi menurut umur</h3>
            <Table>
              <TableHead>
                <TableRow className="hover:bg-transparent">
                  <Th>Rentang umur</Th>
                  <Th numeric>Faktor</Th>
                </TableRow>
              </TableHead>
              <TableBody>
                {reference.depresiasi.map((d) => (
                  <TableRow key={d.umurMin}>
                    <Td className="font-medium">
                      {d.umurMax === null ? `${d.umurMin} tahun atau lebih` : `${d.umurMin}–${d.umurMax} tahun`}
                    </Td>
                    <Td numeric>{pct(d.faktorBp)}</Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-base font-semibold text-foreground">Aturan kapan taksiran wajib</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {reference.aturan.map((a) => (
              <li key={a.jenisObjek} className="rounded-xl border border-border/80 bg-background/60 p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{jenisLabel(a.jenisObjek)}</span>
                  <Badge tone={a.kewajiban === "wajib" ? "info" : a.kewajiban === "opsional" ? "neutral" : "notice"}>
                    {a.kewajiban === "wajib" ? "Wajib" : a.kewajiban === "opsional" ? "Opsional" : "Tidak ditaksir"}
                  </Badge>
                </div>
                <span className="block text-sm text-muted">
                  {a.kewajiban === "wajib"
                    ? "Wajib ditaksir"
                    : a.kewajiban === "opsional"
                      ? "Opsional; boleh tidak ditaksir dengan alasan"
                      : `Tidak ditaksir: ${a.alasan}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <Card id="basis" className="scroll-mt-24 space-y-4">
        <CardHeader eyebrow="05 · Bukti & Sumber" title="Basis penilaian" />
        <ul className="grid gap-3 sm:grid-cols-2">
          {Object.keys(BASIS_LABEL).map((b) => (
            <li key={b} className="rounded-xl border border-border/80 bg-background/60 p-3.5 space-y-1">
              <span className="block font-medium text-foreground">{BASIS_LABEL[b]}</span>
              <span className="block text-sm leading-relaxed text-muted">{BASIS_HINT[b]}</span>
            </li>
          ))}
        </ul>
        <Alert tone="info">
          Penanda “terverifikasi” tidak dapat dipakai untuk keterangan pemilik dan taksiran cepat. Taksir cepat wajib
          ditinjau validator sebelum final.
        </Alert>
      </Card>

      <div id="alur" className="scroll-mt-24 grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader eyebrow="06 · Tata Kelola" title="Alur dan validasi" />
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/70 bg-background/70 px-3.5 py-2.5 font-mono text-xs text-foreground">
            <Badge tone="neutral">Draft</Badge>
            <span className="text-muted">→</span>
            <Badge tone="info">Diajukan</Badge>
            <span className="text-muted">→</span>
            <Badge tone="success">Divalidasi</Badge>
            <span className="text-muted">/</span>
            <Badge tone="notice">Dikembalikan</Badge>
            <span className="text-muted">→</span>
            <Badge tone="neutral">Ditutup</Badge>
          </div>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted sm:text-base">
            <li>Nilai final ditetapkan validator, dengan alasan revisi bila berbeda dari nilai awal. Validator tidak boleh sama dengan penilai; pengecualiannya hanya System Admin.</li>
            <li>Tingkat peran: System Admin, Pimpinan, Validator, lalu Petugas. Pimpinan dan System Admin juga dapat membuat kejadian dan meninjau; hanya System Admin yang dapat mengubah catatan yang sudah ditutup. Akun baru tidak punya peran sampai didaftarkan System Admin atau Pimpinan.</li>
            <li>Record tidak dapat divalidasi sebelum semua komponen yang ditaksir bernilai final.</li>
            <li>Record tidak dapat ditutup sebelum jam, koordinat, luas, dan penyebab terisi (atau diberi alasan) dan pendataan selesai. Record yang ditutup tidak dapat diubah.</li>
            <li>Kerugian yang masih didata berstatus “Dalam pendataan” dengan pengingat tindak lanjut sampai nilai final terisi.</li>
            <li>Aturan ini ditegakkan oleh database (trigger dan RLS), bukan hanya oleh tampilan.</li>
          </ul>
        </Card>

        <Card className="space-y-4">
          <CardHeader eyebrow="07 · Rujukan & Batasan" title="Dasar pedoman dan batasan" />
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted sm:text-base">
            <li>Kajian yang melatarbelakangi Ashledger menemukan bahwa Permendagri 114/2018 hanya mencontohkan taksiran kerugian tanpa metode baku. Ashledger melengkapinya dengan pencatatan basis dan validasi; aplikasi ini tidak menggantikan peraturan tersebut.</li>
            <li>Rumus di atas adalah pendekatan kerja yang transparan. Penilaian bangunan tetap memerlukan tinjauan ahli, idealnya berlatar teknik sipil, sehingga setiap nilai melewati validator.</li>
            <li>Tidak ada angka di aplikasi ini yang diklaim sebagai standar atau tarif resmi pemerintah.</li>
            <li>Hasil membantu pemilik terdampak untuk klaim asuransi dan bantuan pemulihan karena basis dan sumber nilainya terdokumentasi.</li>
          </ul>
        </Card>
      </div>

      <Reveal>
        <Card id="sistem" className="scroll-mt-24 space-y-4">
          <CardHeader
            eyebrow="08 · Data & Sistem"
            title="Lokasi, rekap, dan sinkronisasi"
            description="Cara data lapangan sampai ke server dan dihitung menjadi angka rekap."
          />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-border/70 bg-background/60 p-4 space-y-2">
              <p className="font-semibold text-foreground">Lokasi otomatis</p>
              <p className="text-sm leading-relaxed text-muted">
                “Gunakan lokasi saat ini” mengisi koordinat dari perangkat, lalu meminta alamat ke layanan peta
                OpenStreetMap lewat server. Hanya koordinat yang dikirim, tanpa data kejadian atau nama. Nama kecamatan
                dan kelurahan dicocokkan ke daftar resmi di aplikasi; yang tidak dikenali dibiarkan kosong untuk dipilih
                petugas. Hasilnya perlu diperiksa.
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/60 p-4 space-y-2">
              <p className="font-semibold text-foreground">Rekap dari server</p>
              <p className="text-sm leading-relaxed text-muted">
                Untuk akun yang tersinkron, rekap dan dashboard kualitas hanya menghitung catatan yang sudah sampai di
                server (bukan draf, bukan data demo), supaya angkanya sama di semua akun. Catatan di perangkat yang belum
                terkirim diberi keterangan dan belum dihitung. Akun petugas hanya melihat catatannya sendiri.
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/60 p-4 space-y-2">
              <p className="font-semibold text-foreground">Batas isian</p>
              <p className="text-sm leading-relaxed text-muted">
                Isian rupiah dibatasi paling banyak Rp 100 miliar agar salah ketik angka nol tertangkap saat mengetik.
                Batas ini hanya penjaga di formulir, bukan pernyataan tentang kerugian yang nyata, dan perlu divalidasi
                DPKP.
              </p>
            </div>
          </div>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted sm:text-base">
            <li>Data disimpan lebih dulu di perangkat, lalu disinkronkan tiap 30 detik, saat sambungan kembali, dan saat aplikasi dibuka.</li>
            <li>Perubahan di dua tempat tidak saling menimpa: ditandai konflik dan dipilih manual. Komponen yang dihapus di server ikut dihapus dari perangkat pada sinkronisasi berikutnya.</li>
            <li>
              Bila ada yang belum terkirim, aplikasi meminta Background Sync agar browser membangunkan aplikasi begitu
              sinyal kembali, dan menampilkan jumlahnya di ikon aplikasi yang terpasang. Keduanya bergantung pada
              browser (Chrome atau Edge) dan tidak berjalan bila aplikasi sudah ditutup sepenuhnya.
            </li>
            <li>
              Bantuan AI hanya mengusulkan: mengusulkan isian dari catatan teks, dan mendeskripsikan foto. AI tidak
              pernah menentukan tingkat kerusakan atau nilai rupiah, dan petugas yang menerima atau menolaknya. Draf
              narasi laporan disusun dari isian petugas dengan templat tetap, tanpa AI.
            </li>
          </ul>
        </Card>
      </Reveal>
    </div>
  );
}
