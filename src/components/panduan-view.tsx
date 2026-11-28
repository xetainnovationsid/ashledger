"use client";

import { Pictogram, TINGKAT_LABEL } from "@/components/damage-picker";
import { Reveal } from "@/components/motion";
import { Badge, Card } from "@/components/ui";
import { TINGKAT_ORDER } from "@/lib/calc/reference";
import { useActiveReference } from "@/lib/db/hooks";
import { BASIS_HINT, BASIS_LABEL } from "@/lib/labels";

const pct = (bp: number) => `${(bp / 100).toLocaleString("id-ID")}%`;

/** Field guide for officers without a civil-engineering background. Rates and descriptions come from the active reference data. */
export function PanduanView() {
  const reference = useActiveReference();
  return (
    <div className="space-y-6">
      <Reveal>
        <Card className="space-y-3">
          <h2 className="text-xl font-semibold tracking-[-0.015em]">Urutan kerja di lokasi</h2>
          <ol className="list-decimal space-y-2.5 pl-5">
            <li><strong>Catat kejadian</strong>: tanggal, jam, lokasi, jenis objek, penyebab, korban. Jika ada yang belum diketahui, kosongkan dan tulis alasannya; itu keputusan yang sah.</li>
            <li><strong>Tambahkan aset yang terdampak</strong>: bangunan, isi bangunan, kendaraan, mesin, stok. Aset yang sengaja tidak ditaksir dicatat dengan alasannya.</li>
            <li><strong>Pilih pita kerusakan</strong> dari gambar di bawah. Tidak perlu menghitung persen: aplikasi memakai nilai tengah pita. Bila Anda dapat memperkirakan lebih tepat, isi persentase sendiri di dalam pita itu.</li>
            <li><strong>Periksa hasil dan catat basisnya</strong>: dari mana nilai itu berasal, dan apakah ada bukti selain keterangan pemilik. Hasil memisahkan bangunan dan isi, dengan total di bawahnya, serta nilai sebelum kejadian dan aset yang diselamatkan.</li>
            <li><strong>Ajukan</strong> agar ditinjau validator. Nilai final baru ada setelah validator menetapkannya.</li>
          </ol>
        </Card>
      </Reveal>

      <Reveal>
        <Card className="space-y-4">
          <h2 className="text-xl font-semibold tracking-[-0.015em]">Memilih pita kerusakan</h2>
          <p className="text-muted">Jika ragu di antara dua pita, pilih yang lebih ringan dan tulis alasannya. Persentase manual harus berada di dalam pita yang dipilih; hasil tetap berupa rentang. Validator akan menilai ulang.</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {TINGKAT_ORDER.map((t) => {
              const k = reference.kerusakan.find((x) => x.tingkat === t);
              return (
                <li key={t} className="flex items-center gap-3 rounded-xl border border-border/85 bg-background/50 p-3.5">
                  <span className="text-primary"><Pictogram tingkat={t} /></span>
                  <span>
                    <span className="block font-medium">{TINGKAT_LABEL[t]}{k ? <span className="ml-2 font-mono text-xs font-normal text-muted">{pct(k.min)} – {pct(k.max)}</span> : null}</span>
                    <span className="block text-sm text-muted">{k?.deskripsi}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </Reveal>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Mengisi data bangunan</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Luas terdampak</strong>: panjang × lebar bagian yang rusak, bukan seluruh persil. Contoh: 8 m × 10 m = 80 m². Untuk bangunan bertingkat, jumlahkan luas lantai yang terdampak.</li>
          <li><strong>Umur bangunan</strong>: tanyakan kepada pemilik atau tetangga. Perkiraan boleh, asalkan jujur; validator dapat memeriksanya.</li>
          <li><strong>Kelas bangunan</strong>: pilih yang paling mendekati kondisi sebelum kebakaran.</li>
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Mengisi isi bangunan, kendaraan, mesin, dan stok</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Catat satu baris per jenis barang: nama, jumlah, dan <strong>nilai pasar per unit</strong> (harga barang sejenis dalam kondisi serupa sebelum kejadian, bukan harga baru).</li>
          <li>Contoh: “Lemari kayu · 2 unit · Rp1.500.000”.</li>
          <li><strong>Usaha kecil tanpa catatan</strong>: gunakan inventaris terpandu. Tanyakan barang dagangan, peralatan kerja, perabot, dan kendaraan usaha. Foto nota bila ada.</li>
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Nilai sebelum kejadian dan kerugian tidak langsung</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Nilai sebelum kejadian</strong> dihitung otomatis dari data yang Anda isi. Ganti hanya bila ada angka yang lebih tepat, misalnya dari nota, dokumen kepemilikan, atau laporan penilai; penggantian tercatat di riwayat.</li>
          <li><strong>Aset diselamatkan</strong> tidak perlu diisi: aplikasi menghitungnya sebagai nilai sebelum kejadian dikurangi kerugian.</li>
          <li><strong>Kerugian tidak langsung</strong> (misalnya gangguan usaha atau biaya tempat tinggal sementara) cukup ditulis di kolom catatan. Catatan ini tidak dihitung dalam angka mana pun.</li>
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Keterangan pemilik atau terverifikasi?</h2>
        <p className="text-muted">Keduanya sah dicatat. Yang penting, jenisnya jelas supaya validator dan pihak lain tahu seberapa kuat dasar nilainya.</p>
        <ul className="space-y-2">
          {Object.keys(BASIS_LABEL).map((b) => (
            <li key={b}>
              <span className="font-medium">{BASIS_LABEL[b]}</span>{" "}
              {b === "keterangan_pemilik" || b === "taksiran_cepat" ? <Badge tone="notice">Tidak dapat ditandai terverifikasi</Badge> : null}
              <span className="block text-sm text-muted">{BASIS_HINT[b]}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-2">
        <h2 className="text-xl font-semibold">Bila sinyal buruk atau waktu terbatas</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Semua isian tersimpan otomatis di perangkat dan dikirim saat tersambung. Anda tidak perlu menunggu sinyal.</li>
          <li><strong>Taksir cepat</strong> mencatat perkiraan awal dan menandainya untuk ditinjau validator. Lengkapi kemudian bila memungkinkan.</li>
          <li>Jika kerugian belum selesai didata, tandai “Dalam pendataan” dan tentukan tanggal tindak lanjut; aplikasi akan mengingatkan.</li>
        </ul>
      </Card>
    </div>
  );
}
