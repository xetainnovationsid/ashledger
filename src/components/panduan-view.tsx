"use client";

import { Pictogram, TINGKAT_LABEL } from "@/components/damage-picker";
import { Reveal } from "@/components/motion";
import { Alert, Badge, Card, CardHeader } from "@/components/ui";
import { TINGKAT_ORDER } from "@/lib/calc/reference";
import { useActiveReference } from "@/lib/db/hooks";
import { BASIS_HINT, BASIS_LABEL } from "@/lib/labels";

const pct = (bp: number) => `${(bp / 100).toLocaleString("id-ID")}%`;

const FIELD_STEPS = [
  {
    code: "01",
    title: "Catat kejadian",
    detail:
      "Isi tanggal, jam, lokasi, jenis objek, penyebab, dan korban. Di lokasi, tekan “Gunakan lokasi saat ini” agar koordinat, alamat, kecamatan, dan kelurahan terisi otomatis, lalu periksa hasilnya. Kecamatan dan kelurahan wajib dipilih. Jika ada isian lain yang belum diketahui, kosongkan dan tulis alasannya; itu keputusan yang sah.",
  },
  {
    code: "02",
    title: "Tambahkan aset yang terdampak",
    detail:
      "Catat bangunan, isi bangunan, kendaraan, mesin, atau stok. Setelah kelurahan dipilih, komponen Lahan ditambahkan otomatis dengan harga tanah referensi; hapus atau tandai “Tidak ditaksir” bila tidak perlu. Aset yang sengaja tidak ditaksir dicatat dengan alasannya.",
  },
  {
    code: "03",
    title: "Pilih pita kerusakan",
    detail:
      "Pilih dari gambar kategori di bawah tanpa perlu menghitung persen: aplikasi memakai nilai tengah pita. Bila Anda dapat memperkirakan lebih tepat, isi persentase sendiri di dalam pita itu.",
  },
  {
    code: "04",
    title: "Periksa hasil dan catat basisnya",
    detail:
      "Catat dari mana nilai berasal dan apakah ada bukti selain keterangan pemilik. Hasil memisahkan bangunan dan isi, dengan total di bawahnya, serta nilai sebelum kejadian dan aset yang diselamatkan.",
  },
  {
    code: "05",
    title: "Ajukan untuk validasi",
    detail: "Ajukan agar ditinjau validator. Nilai final baru ada setelah validator menetapkannya.",
  },
] as const;

/** Field guide for officers without a civil-engineering background. Rates and descriptions come from the active reference data. */
export function PanduanView() {
  const reference = useActiveReference();
  return (
    <div className="space-y-8">
      <Reveal>
        <Card className="space-y-5">
          <CardHeader
            eyebrow="Tahapan Utama"
            title="Urutan kerja di lokasi"
            description="Ikuti lima langkah berurutan berikut saat mendata kejadian di lapangan."
          />
          <ol className="space-y-3">
            {FIELD_STEPS.map((step) => (
              <li
                key={step.code}
                className="flex items-start gap-3.5 rounded-xl border border-border/80 bg-background/70 p-4"
              >
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/15 font-mono text-xs font-semibold text-primary">
                  {step.code}
                </span>
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">{step.title}</p>
                  <p className="text-sm leading-relaxed text-muted sm:text-base">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </Reveal>

      <Reveal>
        <Card className="space-y-5">
          <CardHeader
            eyebrow="Kategori Kerusakan"
            title="Memilih pita kerusakan"
            description="Cocokkan kondisi fisik di lokasi dengan lima pita persentase berikut."
          />
          <Alert tone="info" title="Catatan saat ragu">
            Jika ragu di antara dua pita, pilih yang lebih ringan dan tulis alasannya. Persentase manual harus berada di
            dalam pita yang dipilih; hasil tetap berupa rentang. Validator akan menilai ulang.
          </Alert>
          <ul className="grid gap-3 sm:grid-cols-2">
            {TINGKAT_ORDER.map((t) => {
              const k = reference.kerusakan.find((x) => x.tingkat === t);
              return (
                <li
                  key={t}
                  className="flex items-start gap-3.5 rounded-xl border border-border/85 bg-background/65 p-4"
                >
                  <span className="mt-0.5 shrink-0 text-primary" aria-hidden="true">
                    <Pictogram tingkat={t} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{TINGKAT_LABEL[t]}</span>
                      {k ? (
                        <Badge tone="neutral">
                          {pct(k.min)} – {pct(k.max)}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-sm leading-relaxed text-muted">{k?.deskripsi}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </Reveal>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader eyebrow="Aktivitas · Bangunan" title="Mengisi data bangunan" />
          <ul className="space-y-3 text-sm leading-relaxed text-muted sm:text-base">
            <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
              <strong className="block font-medium text-foreground">Luas terdampak</strong>
              Panjang × lebar bagian yang rusak, bukan seluruh persil. Contoh: 8 m × 10 m = 80 m². Untuk bangunan
              bertingkat, jumlahkan luas lantai yang terdampak.
            </li>
            <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
              <strong className="block font-medium text-foreground">Umur bangunan</strong>
              Tanyakan kepada pemilik atau tetangga. Perkiraan boleh, asalkan jujur; validator dapat memeriksanya.
            </li>
            <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
              <strong className="block font-medium text-foreground">Kelas bangunan</strong>
              Pilih yang paling mendekati kondisi sebelum kebakaran.
            </li>
          </ul>
        </Card>

        <Card className="space-y-4">
          <CardHeader eyebrow="Aktivitas · Aset & Isi" title="Isi bangunan, kendaraan, mesin, dan stok" />
          <ul className="space-y-3 text-sm leading-relaxed text-muted sm:text-base">
            <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
              <strong className="block font-medium text-foreground">Satu baris per jenis barang</strong>
              Catat nama, jumlah, dan <strong className="text-foreground">nilai pasar per unit</strong> (harga barang
              sejenis dalam kondisi serupa sebelum kejadian, bukan harga baru).
            </li>
            <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
              <strong className="block font-medium text-foreground">Contoh pengisian</strong>
              “Lemari kayu · 2 unit · Rp1.500.000”.
            </li>
            <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
              <strong className="block font-medium text-foreground">Usaha kecil tanpa catatan</strong>
              Gunakan inventaris terpandu. Tanyakan barang dagangan, peralatan kerja, perabot, dan kendaraan usaha. Foto
              nota bila ada.
            </li>
          </ul>
        </Card>
      </div>

      <Card className="space-y-4">
        <CardHeader eyebrow="Aktivitas · Lahan" title="Menaksir lahan dengan harga tanah referensi" />
        <ul className="space-y-3 text-sm leading-relaxed text-muted sm:text-base">
          <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
            <strong className="block font-medium text-foreground">Pilih kelurahan lebih dulu</strong>
            Harga tanah diambil per kelurahan. Tanpa kelurahan, kartu harga tanah tidak muncul.
          </li>
          <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
            <strong className="block font-medium text-foreground">Baca kartu “Harga tanah referensi”</strong>
            Kartu menampilkan NJOP kelurahan (nilai pajak), harga pasar kecamatan (harga tawaran), dan rentang nilai
            untuk luas yang Anda isi. NJOP bukan harga jual, jadi rentangnya hanya gambaran.
          </li>
          <li className="rounded-xl border border-border/70 bg-background/55 p-3.5">
            <strong className="block font-medium text-foreground">“Pakai nilai tengah”</strong>
            Tombol ini menyalin nilai tengah ke daftar item. Setelah itu pilih tingkat kerusakannya seperti item lain.
            Bila lokasinya jelas lebih mahal atau lebih murah dari rata-rata kelurahan, tulis alasannya di catatan.
          </li>
        </ul>
      </Card>

      <Card className="space-y-4">
        <CardHeader eyebrow="Aktivitas · Nilai & Catatan" title="Nilai sebelum kejadian dan kerugian tidak langsung" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-border/70 bg-background/55 p-4 space-y-1.5">
            <p className="font-semibold text-foreground">Nilai sebelum kejadian</p>
            <p className="text-sm leading-relaxed text-muted">
              Dihitung otomatis dari data yang Anda isi. Ganti hanya bila ada angka yang lebih tepat, misalnya dari nota,
              dokumen kepemilikan, atau laporan penilai; penggantian tercatat di riwayat.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-background/55 p-4 space-y-1.5">
            <p className="font-semibold text-foreground">Aset diselamatkan</p>
            <p className="text-sm leading-relaxed text-muted">
              Tidak perlu diisi: aplikasi menghitungnya sebagai nilai sebelum kejadian dikurangi kerugian.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-background/55 p-4 space-y-1.5">
            <p className="font-semibold text-foreground">Kerugian tidak langsung</p>
            <p className="text-sm leading-relaxed text-muted">
              Misalnya gangguan usaha atau biaya tempat tinggal sementara: cukup ditulis di kolom catatan dan tidak
              dihitung dalam angka mana pun.
            </p>
          </div>
        </div>
        <Alert tone="info" title="Salah ketik angka nol">
          Isian rupiah dibatasi paling banyak Rp 100 miliar. Bila angka melebihi batas itu, muncul catatan dan angka
          perlu diperiksa ulang; biasanya ada nol yang berlebih.
        </Alert>
      </Card>

      <Card className="space-y-4">
        <CardHeader
          eyebrow="Basis Penilaian"
          title="Keterangan pemilik atau terverifikasi?"
          description="Keduanya sah dicatat. Yang penting, jenisnya jelas supaya validator dan pihak lain tahu seberapa kuat dasar nilainya."
        />
        <ul className="grid gap-3 sm:grid-cols-2">
          {Object.keys(BASIS_LABEL).map((b) => (
            <li key={b} className="rounded-xl border border-border/80 bg-background/60 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-foreground">{BASIS_LABEL[b]}</span>
                {b === "keterangan_pemilik" || b === "taksiran_cepat" ? (
                  <Badge tone="notice">Tidak dapat ditandai terverifikasi</Badge>
                ) : null}
              </div>
              <p className="text-sm leading-relaxed text-muted">{BASIS_HINT[b]}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-4">
        <CardHeader eyebrow="Kondisi Khusus Lapangan" title="Bila sinyal buruk atau waktu terbatas" />
        <Alert tone="notice" title="Dapat bekerja tanpa sinyal">
          Semua isian tersimpan otomatis di perangkat dan dikirim saat tersambung. Anda tidak perlu menunggu sinyal.
        </Alert>
        <Alert tone="info" title="Cara tahu data sudah terkirim">
          Lihat lencana status di bagian atas: “Offline · tersimpan lokal” atau “Belum tersinkron” berarti catatan masih
          di perangkat. Bila aplikasi dipasang di layar utama, jumlah catatan yang belum terkirim juga muncul di ikon
          aplikasi pada browser yang mendukungnya. Begitu sinyal kembali, buka aplikasi sebentar agar pengiriman
          berjalan; aplikasi yang sudah ditutup sepenuhnya tidak dapat mengirim sendiri. Lokasi otomatis dan bantuan AI
          memerlukan internet; bagian lain tetap dapat diisi manual tanpa sinyal.
        </Alert>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted sm:text-base">
          <li>
            <strong className="text-foreground">Taksir cepat</strong> mencatat perkiraan awal dan menandainya untuk
            ditinjau validator. Lengkapi kemudian bila memungkinkan.
          </li>
          <li>
            <strong className="text-foreground">Bantuan AI</strong> hanya mengusulkan: isian dari catatan teks, deskripsi
            foto, dan draf narasi laporan. Anda yang menerima, mengubah, atau menolaknya; AI tidak pernah menentukan
            tingkat kerusakan maupun nilai rupiah.
          </li>
          <li>
            Jika kerugian belum selesai didata, tandai “Dalam pendataan” dan tentukan tanggal tindak lanjut; aplikasi
            akan mengingatkan.
          </li>
        </ul>
      </Card>
    </div>
  );
}
