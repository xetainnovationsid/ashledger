"use client";

import { Reveal } from "@/components/motion";
import { Badge, Card } from "@/components/ui";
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

function StatusBadge({ s }: { s: "perlu_divalidasi" | "tervalidasi" }) {
  return <Badge tone={s === "tervalidasi" ? "info" : "notice"}>{s === "tervalidasi" ? "Tervalidasi" : "Perlu divalidasi DPKP"}</Badge>;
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
    <div className="space-y-3">
      <div className="space-y-1.5 rounded-lg bg-background p-3">
        <p className="font-medium">Bangunan (masukan contoh: {luas} m², kelas “{kelas.kelas}”, umur {umur} tahun, pita Ringan)</p>
        <Formula display tex={`${idn(luas)}\\,\\text{m}^2 \\times ${rpTex(kelas.hargaPerM2)}/\\text{m}^2 \\times \\text{kerusakan } ${rangePctTex(kerusakanRingan)} \\times \\text{depresiasi } ${pctTex(dep)}`} />
        <Formula display tex={`= ${rangeRpTex(b.nilai)}`} />
        <p className="text-sm text-muted">Dengan persentase manual {pct(manualBp)} di dalam pita yang sama:</p>
        <Formula display tex={`${idn(luas)}\\,\\text{m}^2 \\times ${rpTex(kelas.hargaPerM2)}/\\text{m}^2 \\times \\text{kerusakan } ${pctTex(kerusakanManual.min)} \\;/\\; ${pctTex(kerusakanManual.tengah)}\\ \\text{(manual)} \\;/\\; ${pctTex(kerusakanManual.max)} \\times \\text{depresiasi } ${pctTex(dep)}`} />
        <Formula display tex={`= ${rangeRpTex(bm.nilai)}`} />
        <p className="text-sm text-muted">Minimum dan maksimum tetap batas pita.</p>
        <Formula display tex={`\\text{nilai sebelum kejadian} = ${rpTex(sebelumBangunan)} \\qquad \\text{aset diselamatkan} = ${rangeRpTex(selamatBangunan)}`} />
      </div>
      <div className="space-y-1.5 rounded-lg bg-background p-3">
        <p className="font-medium">Isi bangunan (masukan contoh: {jumlahLemari} lemari, {formatRupiah(nilaiLemari)} per unit, pita Berat)</p>
        <Formula display tex={`${idn(jumlahLemari)} \\times ${rpTex(nilaiLemari)} \\times \\text{kerusakan } ${rangePctTex(kerusakanBerat)}`} />
        <Formula display tex={`= ${rangeRpTex(c.nilai)}`} />
        <Formula display tex={`\\text{nilai sebelum kejadian} = ${rpTex(sebelumIsi)} \\qquad \\text{aset diselamatkan} = ${rangeRpTex(selamatIsi)}`} />
      </div>
      <div className="space-y-1.5 rounded-lg border border-primary p-3">
        <p className="font-medium">Total (bangunan + isi, dengan persentase bawaan)</p>
        <Formula display tex={`\\text{kerugian} = ${rangeRpTex(total)}`} />
        <Formula display tex={`\\text{nilai sebelum kejadian} = ${rpTex(sebelumBangunan + sebelumIsi)}`} />
      </div>
      <p className="text-sm text-muted">Urutan angka: minimum / nilai tengah / maksimum. Masukan di atas rekaan untuk contoh; harga, depresiasi, dan pita persentase berasal dari versi referensi aktif.</p>
    </div>
  );
}

export function MetodologiView() {
  const reference = useActiveReference();
  return (
    <div className="space-y-6">
      <Reveal>
        <Card className="space-y-2.5">
          <h2 className="text-xl font-semibold tracking-[-0.015em]">Prinsip</h2>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Setiap nilai kerugian memuat basis penilaian, nilai awal, nilai final, penilai, validator, dan tanggal validasi.</li>
            <li>Hasil selalu berupa rentang (minimum, nilai tengah, maksimum) dengan rincian rumus yang dapat ditelusuri.</li>
            <li>Kekosongan adalah keputusan yang tercatat (“tidak ditaksir” beserta alasan), bukan data yang hilang.</li>
            <li>Record tidak dapat ditutup sebelum kolom wajib terisi dan nilai final divalidasi oleh orang selain penilai.</li>
            <li>Setiap perubahan tercatat: siapa, kapan, nilai lama dan baru, serta versi referensi yang berlaku.</li>
          </ol>
        </Card>
      </Reveal>

      <Reveal>
        <Card className="space-y-3">
          <h2 className="text-xl font-semibold tracking-[-0.015em]">Rumus</h2>
          <p>Semua uang dihitung sebagai bilangan bulat rupiah dan pembulatan dilakukan satu kali, di akhir.</p>
          <div className="rounded-lg border border-border/70 bg-background/80 p-3.5">
            <p className="font-medium">Bangunan</p>
            <Formula display tex={"\\text{kerugian} = \\text{luas terdampak} \\times \\text{harga satuan per m}^2 \\times \\text{persentase kerusakan} \\times \\text{faktor depresiasi umur}"} />
          </div>
          <div className="rounded-lg border border-border/70 bg-background/80 p-3.5">
            <p className="font-medium">Isi bangunan, kendaraan, mesin, stok</p>
            <Formula display tex={"\\text{kerugian} = \\sum \\big(\\text{jumlah item} \\times \\text{nilai pasar per unit} \\times \\text{persentase kerusakan}\\big)"} />
          </div>
          <div className="rounded-lg bg-background p-3.5">
            <p className="font-medium">Persentase kerusakan: pita dan nilai manual</p>
            <p>
              Kerusakan dipilih sebagai pita persentase (tidak ada kerusakan, terdampak, ringan, berat, hancur). Nilai tengah
              pita dipakai bila petugas tidak mengisi persentase sendiri. Bila petugas mengisi persentase di dalam pita,
              persentase itu menjadi nilai tengah, sedangkan batas bawah dan batas atas pita tetap menjadi minimum dan maksimum,
              sehingga hasil tetap berupa rentang. Persentase di luar pita ditolak.
            </p>
          </div>
          <div className="rounded-lg bg-background p-3.5">
            <p className="font-medium">Nilai sebelum kejadian dan aset diselamatkan</p>
            <Formula display tex={"\\text{nilai sebelum kejadian} = \\text{luas} \\times \\text{harga satuan} \\times \\text{faktor depresiasi} \\quad (\\text{item: jumlah} \\times \\text{nilai pasar})"} />
            <p>
              Petugas dapat menggantinya dengan angka dari dokumen atau penilai, dan penggantian itu tercatat.
            </p>
            <Formula display tex={"\\text{aset diselamatkan} = \\max\\big(0,\\ \\text{nilai sebelum kejadian} - \\text{kerugian}\\big)"} />
            <p>Dihitung per komponen. Kerugian terbesar memberi aset diselamatkan terkecil.</p>
          </div>
          <div className="rounded-lg bg-background p-3.5">
            <p className="font-medium">Bangunan, isi, dan total</p>
            <p>
              Ringkasan memisahkan <strong>bangunan</strong> dan <strong>isi</strong> (isi bangunan, mesin, stok), ditambah kelompok lainnya
              (kendaraan, lahan, sampah), masing-masing dengan subtotal. <strong>Total</strong> berada di bawahnya dan menjumlahkan semua kelompok.
              Komponen yang tidak ditaksir ditampilkan terpisah dengan alasannya dan tidak dihitung sebagai nol.
            </p>
          </div>
          <div className="rounded-lg bg-background p-3.5">
            <p className="font-medium">Kerugian tidak langsung</p>
            <p>Kerugian tidak langsung (misalnya gangguan usaha) hanya dicatat sebagai keterangan dan <strong>tidak dihitung</strong> dalam angka atau total mana pun.</p>
          </div>
          <h3 className="pt-2 font-semibold">Contoh perhitungan</h3>
          <Examples reference={reference} />
        </Card>
      </Reveal>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">Data referensi yang sedang berlaku</h2>
          <Badge tone="info">{reference.versi.label}</Badge>
          <StatusBadge s={reference.versi.status} />
        </div>
        <p className="rounded-lg bg-notice-bg p-3 text-notice-fg">
          Angka di bawah adalah <strong>contoh kerja</strong>, bukan standar atau tarif resmi. Admin dapat mengubahnya per versi,
          dan setiap angka berlabel sumber dan status “perlu divalidasi DPKP” sampai diverifikasi. {reference.versi.sumber}
        </p>

        <h3 className="font-semibold">Pita persentase kerusakan</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left">
            <thead className="text-sm text-muted"><tr><th className="py-1 font-medium">Tingkat</th><th className="py-1 font-medium">Minimum</th><th className="py-1 font-medium">Tengah</th><th className="py-1 font-medium">Maksimum</th><th className="py-1 font-medium">Penjelasan</th></tr></thead>
            <tbody>
              {TINGKAT_ORDER.map((t) => {
                const k = reference.kerusakan.find((x) => x.tingkat === t);
                return k ? (
                  <tr key={t} className="border-t border-border align-top">
                    <td className="py-2 pr-2 font-medium">{TINGKAT_LABEL[t]}</td>
                    <td className="py-2 pr-2 tabular-nums">{pct(k.min)}</td><td className="py-2 pr-2 tabular-nums">{pct(k.tengah)}</td><td className="py-2 pr-2 tabular-nums">{pct(k.max)}</td>
                    <td className="py-2 text-sm text-muted">{k.deskripsi}</td>
                  </tr>
                ) : null;
              })}
            </tbody>
          </table>
        </div>

        <h3 className="font-semibold">Harga satuan per m²</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {reference.hargaSatuan.map((h) => (
            <li key={h.kelas} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
              <span>{h.kelas}</span><span className="tabular-nums font-medium">{formatRupiah(h.hargaPerM2)}</span>
            </li>
          ))}
        </ul>

        <h3 className="font-semibold">Faktor depresiasi menurut umur</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {reference.depresiasi.map((d) => (
            <li key={d.umurMin} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
              <span>{d.umurMax === null ? `${d.umurMin} tahun atau lebih` : `${d.umurMin}–${d.umurMax} tahun`}</span>
              <span className="tabular-nums font-medium">{pct(d.faktorBp)}</span>
            </li>
          ))}
        </ul>

        <h3 className="font-semibold">Aturan kapan taksiran wajib</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {reference.aturan.map((a) => (
            <li key={a.jenisObjek} className="rounded-lg border border-border p-3">
              <span className="font-medium">{jenisLabel(a.jenisObjek)}</span>
              <span className="block text-sm text-muted">
                {a.kewajiban === "wajib" ? "Wajib ditaksir" : a.kewajiban === "opsional" ? "Opsional; boleh tidak ditaksir dengan alasan" : `Tidak ditaksir: ${a.alasan}`}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Basis penilaian</h2>
        <ul className="space-y-2">
          {Object.keys(BASIS_LABEL).map((b) => (
            <li key={b}><span className="font-medium">{BASIS_LABEL[b]}</span><span className="block text-sm text-muted">{BASIS_HINT[b]}</span></li>
          ))}
        </ul>
        <p className="text-sm text-muted">Penanda “terverifikasi” tidak dapat dipakai untuk keterangan pemilik dan taksiran cepat. Taksir cepat wajib ditinjau validator sebelum final.</p>
      </Card>

      <Card className="space-y-2">
        <h2 className="text-xl font-semibold">Alur dan validasi</h2>
        <p>Draft → Diajukan → Divalidasi atau Dikembalikan (dengan komentar) → Ditutup.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nilai final ditetapkan validator, dengan alasan revisi bila berbeda dari nilai awal. Validator tidak boleh sama dengan penilai.</li>
          <li>Record tidak dapat divalidasi sebelum semua komponen yang ditaksir bernilai final.</li>
          <li>Record tidak dapat ditutup sebelum jam, koordinat, luas, dan penyebab terisi (atau diberi alasan) dan pendataan selesai. Record yang ditutup tidak dapat diubah.</li>
          <li>Kerugian yang masih didata berstatus “Dalam pendataan” dengan pengingat tindak lanjut sampai nilai final terisi.</li>
          <li>Aturan ini ditegakkan oleh database (trigger dan RLS), bukan hanya oleh tampilan.</li>
        </ul>
      </Card>

      <Card className="space-y-2">
        <h2 className="text-xl font-semibold">Dasar pedoman dan batasan</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Kajian yang melatarbelakangi Ashledger menemukan bahwa Permendagri 114/2018 hanya mencontohkan taksiran kerugian tanpa metode baku. Ashledger melengkapinya dengan pencatatan basis dan validasi; aplikasi ini tidak menggantikan peraturan tersebut.</li>
          <li>Rumus di atas adalah pendekatan kerja yang transparan. Penilaian bangunan tetap memerlukan tinjauan ahli, idealnya berlatar teknik sipil, sehingga setiap nilai melewati validator.</li>
          <li>Tidak ada angka di aplikasi ini yang diklaim sebagai standar atau tarif resmi pemerintah.</li>
          <li>Hasil membantu pemilik terdampak untuk klaim asuransi dan bantuan pemulihan karena basis dan sumber nilainya terdokumentasi.</li>
        </ul>
      </Card>
    </div>
  );
}
