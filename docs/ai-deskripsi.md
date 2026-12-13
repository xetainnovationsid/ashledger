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

Alternatif di Supabase: Contoh jadwal di Supabase (`pg_cron` + `pg_net`; isi URL dan simpan rahasia di Vault, jangan ditulis di SQL yang disimpan di repo):
```sql
select cron.schedule('ai-deskripsi-foto', '*/3 * * * *', $$
  select net.http_post(
    url := 'https://<domain-aplikasi>/api/ai/proses',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'ai_worker_secret'))
  );
$$);
```
Pengaturan jadwal ini belum ditambahkan ke repo karena tempat deploy belum ditentukan.

## Mode bayangan di DPKP (disarankan sebelum diandalkan)
Prompt (`desc-v1`) hanya pernah diuji pada foto California. Sebelum dipakai petugas sebagai bantuan, jalankan beberapa minggu pada foto asli, lalu lihat:
```
npm run ai:laporan
```
Laporan memuat jumlah pekerjaan per status, tingkat keberterimaan (Sesuai dibanding seluruh yang ditinjau), bagian mana yang paling sering diubah petugas, dan median waktu dari saran sampai ditinjau. Ini mengukur **kesepakatan dengan petugas**, bukan akurasi terhadap kebenaran. Tetapkan ambang kelayakan **sebelum** melihat angkanya, dan jangan dilonggarkan sesudahnya.

## Yang belum terbukti
- Prompt belum diuji pada foto bangunan Surabaya.
- Klaim "mempercepat 50%" belum terbukti. Laporan di atas hanya mengukur waktu meninjau deskripsi. Waktu pelaporan petugas di sistem perlu diukur terpisah, sebelum dan sesudah AI, dan mengukurnya dari kolom `created_at` di server tidak cukup karena draf offline baru tercatat saat sinkron pertama.
- Alur ini belum dijalankan terhadap Supabase sungguhan; ikuti bagian 10 di [uji-supabase.md](uji-supabase.md).
