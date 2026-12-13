# Deskripsi foto oleh AI

AI di Ashledger **hanya membantu**: ia mendeskripsikan apa yang terlihat pada satu foto. Ia tidak pernah menentukan tingkat kerusakan, persentase, atau nilai rupiah, dan tidak menyentuh komponen kerugian. Petugas yang menerima, mengubah, atau menolak setiap deskripsi, lalu menilai seperti biasa. Kegagalan atau ketiadaan AI tidak menghambat pencatatan, pengajuan, maupun validasi.

## Mengapa deskripsi, bukan tebakan tingkat
Percobaan awal menebak tingkat kerusakan dari satu foto (sampel foto kebakaran hutan California milik Cal Fire, bukan foto Surabaya) hanya mencapai kecocokan sekitar 47–55%, dan kelas "ringan" dan "berat" lemah. Kegagalannya terutama karena satu foto sering tidak memperlihatkan seluruh bangunan, bukan karena instruksinya. Karena itu fitur dialihkan ke deskripsi yang dikonfirmasi petugas. Angka itu **bukan** klaim akurasi Ashledger dan tidak berlaku untuk bangunan Surabaya.

## Alur
1. Foto diunggah saat sinkron. Trigger di `foto_bukti` membuat satu baris `ai_job` (tidak ganda).
2. Pekerja server mengambil pekerjaan (`ai_klaim_job`), mengunduh foto, memutar sesuai EXIF, memperkecil, membuang metadata (EXIF dan lokasi), lalu memanggil penyedia AI.
3. Hasil disimpan di `ai_saran` bersama nama model dan versi prompt. Pekerjaan gagal diulang dengan jeda 2, 4, 8 menit (maksimal 3 kali).
4. Petugas melihat "Deskripsi otomatis" di bawah foto dan menjawab: Sesuai, Ubah, atau Tidak sesuai. Peninjau dan waktunya diisi server dan masuk audit trail. Hasil asli model tidak pernah ditimpa.

## Konfigurasi
Semua di `.env.local` (lihat `.env.example`), tidak pernah di klien: `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` (bawaan DeepSeek, API yang kompatibel OpenAI dengan masukan gambar), `AI_WORKER_SECRET`, dan `SUPABASE_SERVICE_ROLE_KEY`. Tanpa `AI_API_KEY` dan `AI_MODEL`, pekerjaan dilewati dan aplikasi berjalan seperti biasa.

## Menjalankan pekerja
Pekerja **tidak berjalan sendiri**; perlu pemanggil terjadwal. Pilih salah satu.

**A. Perintah, dari penjadwal apa pun** (Windows Task Scheduler, cron, jadwal CI). Menjalankan sampai antrean kosong:
```
npm run ai:worker
```

**B. Endpoint HTTP**, bila aplikasi sudah di-deploy:
```
POST /api/ai/proses
Authorization: Bearer <AI_WORKER_SECRET>
```
Tanpa `AI_WORKER_SECRET` dan `CRON_SECRET` endpoint nonaktif (503). Balasannya hanya angka.

**Jadwal otomatis di Vercel:** `vercel.json` memuat jadwal `ai-describe-photos` yang memanggil endpoint ini tiap 15 menit (batas tercepat paket Hobby). Penjadwal Vercel mengirim `CRON_SECRET` sebagai token; isi variabel itu di Vercel (acak, minimal 16 karakter, tandai Sensitive) lalu deploy ulang. Di paket berbayar interval bisa diperpendek. Jadwal baru aktif setelah deployan produksi, dan riwayat jalannya ada di dasbor proyek, menu Schedules.

**Jadwal lebih rapat di Supabase** (`pg_cron` + `pg_net`), berguna di paket Hobby yang dibatasi 15 menit. Jalankan sekali di SQL Editor Supabase. Isi domain, dan masukkan nilai rahasia sendiri ke Vault; jangan ditulis di berkas yang disimpan di repo:
```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Nilai = isi AI_WORKER_SECRET di Vercel. Ketik sendiri di SQL Editor; jangan dikomit.
select vault.create_secret('<isi-AI_WORKER_SECRET>', 'ai_worker_secret');

-- Panggilan dilewati selama rahasia belum ada di Vault, jadi tidak ada 401 sia-sia.
select cron.schedule('ai-deskripsi-foto', '* * * * *', $job$
  select net.http_post(
    url := 'https://<domain-aplikasi>/api/ai/proses',
    headers := jsonb_build_object('Authorization', 'Bearer ' || s.decrypted_secret)
  )
  from vault.decrypted_secrets s
  where s.name = 'ai_worker_secret';
$job$);
```
Cek hasilnya: `select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;` dan `select status_code, created from net._http_response order by created desc limit 5;` (200 = berhasil, 401 = rahasia tidak cocok, 503 = rahasia belum diisi di Vercel). Hentikan dengan `select cron.unschedule('ai-deskripsi-foto');`. Pengaturan ini sengaja tidak masuk migration karena memuat domain dan rahasia khusus tiap lingkungan. Pekerja aman dipanggil bersamaan dengan jadwal Vercel: pekerjaan diklaim lewat `ai_klaim_job`, jadi satu foto tidak diproses dua kali.

## Bantuan petugas lainnya
Tiga bantuan ini sama-sama hanya membantu. Tidak ada yang mengisi, menilai, atau menetapkan nilai sendiri.

**1. Isi dari catatan** (langkah 1, kartu "Isi dari catatan"). Petugas menulis cerita singkat kejadian, lalu `POST /api/ai/isian` mengembalikan usulan untuk tanggal, jam, alamat, kecamatan, jenis objek, penyebab, dan jumlah korban. Petugas mencentang usulan yang dipakai.
- Hanya kolom deskriptif. Koordinat, luas terdampak, tingkat kerusakan, dan nilai rupiah sengaja tidak termasuk; balasan model yang memuat kolom lain dibuang.
- Kolom yang sudah diisi petugas tidak dicentang dan tidak diganti kecuali dicentang sengaja. Kolom yang tidak disebut di catatan dibiarkan kosong.
- Catatan tidak disimpan dan tidak dicatat di log, dan balasan tidak mengulang isinya. Email, nomor telepon, dan deret angka panjang disamarkan sebelum dikirim ke penyedia model. **Nama tidak dapat dikenali dan tidak disamarkan**; petugas diminta tidak menulisnya. Keputusan memakai penyedia model eksternal untuk catatan lapangan perlu persetujuan DPKP.
- Hanya akun berperan petugas atau admin yang aktif. Token sesi pengguna diverifikasi di server; peran dibaca dari `profiles`, bukan dari klien. Tanpa `AI_API_KEY` dan `AI_MODEL` fitur nonaktif (503) dan kartunya tidak mengubah apa pun.
- Prompt `isian-v1`. Uraian kategori penyebab dan jenis objek di dalam prompt hanya membantu model memetakan catatan ke pilihan aplikasi, bukan klasifikasi resmi; perlu dicek DPKP.
- Belum ada pembatas jumlah permintaan per pengguna; panjang catatan dibatasi 1500 karakter.
- Pemakaian usulan ini tidak diberi penanda khusus di riwayat perubahan. Yang tercatat tetap perubahan nilai kolomnya.

**2. Draf narasi laporan** (langkah 4, kartu "Ringkasan untuk laporan"). Disusun dari isian petugas dengan templat tetap, **tanpa model bahasa**: data yang sama selalu menghasilkan teks yang sama, tidak ada angka yang bisa dikarang, tidak ada yang dikirim keluar perangkat, dan jalan saat offline. Kerugian selalu berupa rentang dengan keterangan "belum divalidasi" sampai ada nilai final dari validator; kolom kosong disebut kosong beserta alasan yang dicatat. Belum masuk ke PDF; petugas menyalinnya.

**3. Cek kualitas foto** (bagian Foto bukti). Setelah foto disimpan, perangkat mengukur kecerahan, silau, dan ketajaman (varians Laplacian pada lebar 320 px) dan memberi petunjuk bila foto tampak gelap, terlalu terang, atau kurang tajam. Foto tidak pernah ditolak atau ditahan. Ambang (gelap < 45, terang > 225, buram < 30) adalah angka perkiraan yang **belum divalidasi pada foto lapangan DPKP**, dan dinding hangus yang polos bisa tampak "kurang tajam" padahal fokusnya benar. Hanya diuji dengan gambar sintetis.

## Mode bayangan di DPKP (disarankan sebelum diandalkan)
Prompt (`desc-v1`) hanya pernah diuji pada foto California. Sebelum dipakai petugas sebagai bantuan, jalankan beberapa minggu pada foto asli, lalu lihat:
```
npm run ai:laporan
```
Laporan memuat jumlah pekerjaan per status, tingkat keberterimaan (Sesuai dibanding seluruh yang ditinjau), bagian mana yang paling sering diubah petugas, dan median waktu dari saran sampai ditinjau. Ini mengukur **kesepakatan dengan petugas**, bukan akurasi terhadap kebenaran. Tetapkan ambang kelayakan **sebelum** melihat angkanya, dan jangan dilonggarkan sesudahnya.

## Yang belum terbukti
- Prompt belum diuji pada foto bangunan Surabaya.
- Klaim "mempercepat 50%" belum terbukti. Laporan di atas hanya mengukur waktu meninjau deskripsi. Waktu pelaporan petugas di sistem perlu diukur terpisah, sebelum dan sesudah AI, dan mengukurnya dari kolom `created_at` di server tidak cukup karena draf offline baru tercatat saat sinkron pertama.
- Deskripsi foto sudah dijalankan ujung ke ujung terhadap Supabase sungguhan (foto, antrean, pekerja, saran tersimpan), tetapi hanya dengan foto contoh. Isian dari catatan belum diuji dengan model sungguhan dan belum diukur kesesuaiannya dengan catatan petugas DPKP. Ikuti bagian 10 di [uji-supabase.md](uji-supabase.md) untuk daftar ujinya.
- Belum ada ukuran apakah ketiga bantuan ini benar-benar menghemat waktu petugas.
