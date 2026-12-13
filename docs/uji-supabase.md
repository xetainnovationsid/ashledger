# Checklist uji Supabase

Tujuan: memastikan bagian yang **belum pernah dijalankan terhadap Supabase sungguhan** berfungsi: migrasi, RLS, login, penyimpanan foto, dan sinkronisasi. Kerjakan berurutan; hentikan dan catat bila ada langkah yang gagal. Gunakan proyek uji (bukan produksi) dan data dummy.

Centang `[ ]` lalu isi kolom hasil di bagian akhir.

## 0. Persiapan
- [ ] Proyek Supabase baru (khusus uji). Catat **Project URL**, **anon key**, dan **service role key** (yang terakhir jangan ditempel ke chat, repo, atau klien).
- [ ] `.env.local` berisi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Pastikan `git status` tidak menampilkan `.env.local`.
- [ ] `npm run test`, `npm run lint`, `npm run build` hijau sebelum mulai (pembanding).

## 1. Migrasi
Jalankan `supabase/migrations/*.sql` **berurutan** (SQL Editor satu per satu, atau `supabase db push`).
- [ ] Ketujuh berkas (`…0100` sampai `…0700`) selesai tanpa galat.
- [ ] Jalankan ulang semuanya sekali lagi: tetap tanpa galat dan tanpa data ganda (idempoten).
- [ ] Semua tabel RLS aktif:
  ```sql
  select relname, relrowsecurity from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1;
  ```
  Semua baris `true`.
- [ ] Referensi placeholder: tepat satu versi aktif dan terkunci, berstatus perlu divalidasi.
  ```sql
  select label, aktif, terkunci, status from ref_versi;
  select count(*) from ref_harga_satuan;  -- 5
  ```
- [ ] Bucket privat `bukti` ada (`select id, public from storage.buckets;` → `bukti | false`) dan tiga kebijakan `bukti_*` ada di `storage.objects`.
- [ ] Trigger pembuat profil jalan (lihat langkah 3).

## 2. Data baseline
- [ ] Jalankan `supabase/seed/baseline_statistik.sql`.
- [ ] ```sql
  select count(*), sum(taksiran_kerugian) from statistik_bulanan;  -- 22 | 38858000000
  ```
- [ ] Tanpa login (kunci anon), `statistik_bulanan` terbaca, tetapi `kejadian` ditolak:
  ```bash
  curl "$URL/rest/v1/statistik_bulanan?select=tahun&limit=1" -H "apikey: $ANON" -H "Authorization: Bearer $ANON"
  curl "$URL/rest/v1/kejadian?select=id" -H "apikey: $ANON" -H "Authorization: Bearer $ANON"   # galat izin / kosong
  ```

## 3. Akun dan peran
Buat 4 pengguna di Authentication (petugas, validator, pimpinan, admin; email uji).
- [ ] Setiap pengguna otomatis punya baris di `profiles` dengan `role = 'petugas'`, `nama` dari metadata.
- [ ] Naikkan peran lewat SQL Editor (service role):
  ```sql
  update profiles set role = 'validator' where id = '<uuid validator>';
  update profiles set role = 'pimpinan' where id = '<uuid pimpinan>';
  update profiles set role = 'admin'    where id = '<uuid admin>';
  ```
- [ ] Pengguna biasa **tidak bisa** menaikkan perannya sendiri (lewat klien, `update profiles set role='admin'` mengubah 0 baris).
- [ ] Metadata pendaftaran tidak bisa menentukan peran (daftar dengan `raw_user_meta_data` berisi `"role":"admin"`; peran tetap `petugas`).

## 4. RLS dan alur di database
Meniru peran di SQL Editor (tiap blok dalam satu transaksi):
```sql
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '<uuid pengguna>', true);
-- ... pernyataan uji ...
rollback;
```
Skenario (mirror dari `supabase/tests/db.test.ts`):
- [ ] Petugas A membuat kejadian dengan `dibuat_oleh = A` berhasil; dengan `dibuat_oleh = B` ditolak.
- [ ] Petugas B tidak melihat kejadian A; validator, pimpinan, admin melihat.
- [ ] Pimpinan dan validator tidak bisa membuat kejadian.
- [ ] Petugas: `draft → diajukan` berhasil; `draft → ditutup` ditolak (`transisi_status_tidak_valid`).
- [ ] Validasi ditolak sebelum nilai final terisi (`validasi_ditolak: nilai_final_belum_divalidasi:…`).
- [ ] Hanya validator yang bisa mengisi `nilai_final`; `validator` dan `tanggal_validasi` terisi otomatis dari sesi, `validator_nama` terisi.
- [ ] Nilai final berbeda dari nilai awal tanpa `alasan_revisi` ditolak.
- [ ] Validator yang sama dengan penilai ditolak.
- [ ] Mengembalikan tanpa `catatan_pengembalian` ditolak.
- [ ] Penutupan ditolak bila `jam/lat/lng/luas/penyebab` kosong tanpa alasan di `kolom_tidak_diisi`, atau `pendataan_berlanjut = true`.
- [ ] Setelah `ditutup`, update apa pun ditolak (`record_sudah_ditutup`).
- [ ] `audit_log`: terbaca validator/pimpinan/admin, kosong untuk petugas, `delete` ditolak untuk semua; baris berisi `user_id`, `nilai_lama`, `nilai_baru`, `ref_versi_id`.
- [ ] Referensi: petugas/validator tidak bisa mengubah `ref_*`; admin hanya bisa mengubah versi **tidak terkunci**; `select aktifkan_versi('<id>')` ditolak untuk non-admin dan untuk versi tidak lengkap.

## 5. Penyimpanan foto
- [ ] Petugas pemilik kejadian (status draft/dikembalikan) bisa mengunggah ke `bukti/<kejadian_id>/<file>.jpg`.
- [ ] Petugas lain, serta pengunggahan saat status `diajukan`, ditolak.
- [ ] URL berkas tidak bisa dibuka tanpa tanda tangan (bucket privat).
- [ ] Validator bisa melihat foto kejadian yang bisa ia lihat.

## 6. Login di aplikasi
`npm run build && npm run start`, buka `http://localhost:3000`.
- [ ] Halaman `/masuk` menampilkan form email dan kata sandi, **bukan** daftar akun demo.
- [ ] Salah kata sandi menampilkan pesan netral; kata sandi benar masuk ke `/kejadian`.
- [ ] Peran tampil sesuai `profiles.role` (menu berbeda per peran) dan badge sinkron bukan "Mode lokal".
- [ ] Keluar menghapus sesi. Muat ulang halaman tetap masuk (sesi Supabase) — **catat bila tidak**; saat ini sesi aplikasi disimpan terpisah di localStorage.
- [ ] `grep -r "service_role" .next/static` tidak menemukan apa pun (kunci service role tidak ikut ke klien).

## 7. Sinkronisasi (risiko tertinggi, `src/lib/sync/supabase-remote.ts`)
Pakai dua peramban (atau profil) sebagai dua perangkat: petugas di A, validator di B.

**7a. Kirim pertama**
- [ ] Petugas membuat dan **mengajukan** satu kejadian lengkap (dengan 1 foto). Badge: "1 menunggu dikirim" → "Tersinkron".
- [ ] Di database: baris `kejadian` berstatus `diajukan`, `dibuat_oleh` = petugas, `ref_versi_id` terisi, `meta` berisi `snapshot`; baris `komponen_kerugian` dengan `rincian.draft`; baris `foto_bukti` dan berkas di bucket.
- [ ] Draf dan data contoh **tidak** muncul di database.
- [ ] Sinkron kedua kali: tidak ada perubahan, foto tidak terunggah dua kali.

**7b. Lintas perangkat**
- [ ] Validator (B) masuk: kejadian muncul setelah sinkron dengan penilai, luas, kelas bangunan terbaca benar (cek `jam` berformat HH:MM, `luas_terdampak_m2` tampil sebagai angka).
- [ ] Validator menetapkan nilai final, memvalidasi, menutup; sinkron. Di database status `ditutup`, `nilai_final` dan `validator_nama` terisi.
- [ ] Petugas (A) sinkron: melihat status `ditutup`, nilai final, nama validator, dan alasan revisi.
- [ ] Alur kembalikan: validator mengembalikan dengan komentar → petugas melihat catatan, memperbaiki, mengajukan ulang → validator melihat versi baru; nilai final dibatalkan bila dasar nilai berubah.

**7c. Offline lalu online**
- [ ] Matikan jaringan, ajukan kejadian baru: badge "Tanpa sambungan · 1 menunggu". Nyalakan: terkirim otomatis dalam ±30 detik atau saat event `online`.
- [ ] Galat server (mis. cabut izin sementara) mengisi `syncError`, record tetap "menunggu", dan terkirim setelah izin dipulihkan.

**7d. Konflik**
- [ ] Ubah kejadian yang sama di dua tempat (mis. validator mengembalikan di server, petugas mengubah alamat lokal): record bertanda **konflik**, tidak ada yang tertimpa, tombol "Pakai versi server" dan "Pertahankan versi perangkat" bekerja.

**Titik rawan yang perlu dicek khusus**
- [ ] `upsert` pada `komentar_validasi` dengan `ignoreDuplicates` lolos RLS (hanya ada kebijakan insert dan select).
- [ ] `updateFields` yang menghapus komponen hanya berhasil saat status draft/dikembalikan; saat lain tidak menghapus apa pun.
- [ ] Penanda versi (`stamp` = `updated_at` terbaru) berubah ketika **hanya komponen** yang berubah, supaya sinkron menarik perubahan itu.
- [ ] Kursor tarik (`updated_at` > kursor) tidak melewatkan baris yang berubah pada milidetik yang sama.
- [ ] Tipe: kolom `bigint`/`numeric` kembali sebagai angka (bukan string) pada `nilai_*` dan `luas_terdampak_m2`.

## 8. Data referensi (celah yang diketahui)
Versi referensi **belum disinkronkan**; aplikasi menghitung dengan versi di perangkat, sedangkan server mengisi `ref_versi_id` dengan versi aktif di server.
- [ ] Setelah admin mengaktifkan versi baru di server, catat apakah label versi di PDF/riwayat (lokal) berbeda dari server. Putuskan: sinkronkan `ref_*` ke klien, atau kunci admin hanya mengubah referensi dari server dan tarik ke klien.

## 9. Keamanan
- [ ] Jalankan Security Advisor di dasbor Supabase: tidak ada tabel tanpa RLS, tidak ada fungsi `security definer` yang terbuka berlebihan. Catat temuan.
- [ ] Panggil fungsi `kejadian_masalah` dan `aktifkan_versi` sebagai `anon`: ditolak.
- [ ] Kunci anon tidak bisa menulis ke tabel apa pun.
- [ ] Tidak ada secret pada `git log -p` dan hasil build.


## 10. Deskripsi foto oleh AI (opsional, bila AI dipakai)
Syarat: bagian 1, 3, 4, dan 5 lulus. Migrasi `20261213000100_ai_saran.sql` sudah dijalankan. Kunci AI dan `SUPABASE_SERVICE_ROLE_KEY` hanya di `.env.local` (jangan ditempel ke chat, repo, atau klien).
- [ ] Tabel `ai_job` dan `ai_saran` ada dan RLS aktif. `ai_klaim_job` tidak bisa dipanggil sebagai petugas: `select * from ai_klaim_job(1)` dengan peran `authenticated` → `permission denied`.
- [ ] Unggah satu foto dari aplikasi (akun petugas, bukan demo), tunggu sinkron. Satu baris `ai_job` berstatus `menunggu` muncul untuk foto itu. Unggah ulang foto yang sama: tidak ada baris ganda.
- [ ] Tanpa `AI_API_KEY`, jalankan `npm run ai:worker`: pekerjaan menjadi `dilewati` (alasan: AI belum dikonfigurasi), pencatatan dan pengajuan tetap berjalan normal.
- [ ] Dengan `AI_API_KEY`, `AI_MODEL`, jalankan `npm run ai:worker`: pekerjaan `selesai`, satu baris `ai_saran` terisi, `hasil` tidak memuat `tingkat` atau nilai uang.
- [ ] Foto tampil dengan "Deskripsi otomatis" di halaman kejadian. Tombol Sesuai / Ubah / Tidak sesuai menyimpan keputusan; `ditinjau_oleh` adalah akun petugas dan `ditinjau_pada` terisi; baris audit `ai_saran` muncul di `audit_log`.
- [ ] Setelah kejadian diajukan, petugas tidak bisa lagi mengubah keputusan (pesan galat tampil, data tidak berubah). Validator dapat membaca saran tetapi tombol tidak muncul.
- [ ] `POST /api/ai/proses`: tanpa `AI_WORKER_SECRET` → 503; rahasia salah → 401; rahasia benar → JSON berisi angka saja.
- [ ] Cabut koneksi internet atau pakai kunci AI yang salah: pekerjaan diulang dengan jeda lalu `gagal` setelah 3 percobaan; aplikasi tidak terpengaruh.
- [ ] `npm run ai:laporan` menampilkan hitungan dan tingkat keberterimaan tanpa isi foto.

## 11. Selesai
- [ ] Hapus pengguna dan data uji, atau pakai proyek ini hanya untuk uji.
- [ ] Salin hasil ke tabel di bawah dan buat isu untuk setiap kegagalan.

| Bagian | Hasil (lulus/gagal) | Catatan / tangkapan galat |
|---|---|---|
| 1 Migrasi | | |
| 2 Baseline | | |
| 3 Akun dan peran | | |
| 4 RLS dan alur | | |
| 5 Foto | | |
| 6 Login | | |
| 7 Sinkronisasi | | |
| 8 Referensi | | |
| 9 Keamanan | | |
| 10 Deskripsi foto AI | | |

**Kriteria lulus**: bagian 1–6 dan 9 lulus penuh; bagian 7 lulus untuk 7a–7d; temuan bagian 8 punya keputusan tertulis.
