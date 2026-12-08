-- 1. Token ke tabel terpisah (tanpa audit, tanpa akses langsung)
CREATE TABLE IF NOT EXISTS public.berkas_token (
  berkas_id uuid PRIMARY KEY REFERENCES public.berkas_verifikasi(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE
);
ALTER TABLE public.berkas_token ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.berkas_token FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'berkas_verifikasi' AND column_name = 'token') THEN
    INSERT INTO public.berkas_token (berkas_id, token)
    SELECT bv.id, bv.token FROM public.berkas_verifikasi bv
    ON CONFLICT DO NOTHING;
    ALTER TABLE public.berkas_verifikasi DROP COLUMN token;
  END IF;
END $$;

-- 2. Bersihkan token dari audit lama
UPDATE public.audit_log al
SET nilai_baru = al.nilai_baru - 'token',
    nilai_lama = al.nilai_lama - 'token'
WHERE al.tabel = 'berkas_verifikasi'
  AND ((al.nilai_baru ->> 'token') IS NOT NULL OR (al.nilai_lama ->> 'token') IS NOT NULL);

-- 3. Akses tabel: tidak ada penulisan langsung
ALTER TABLE public.berkas_verifikasi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.berkas_verifikasi FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.berkas_verifikasi TO authenticated;
DROP POLICY IF EXISTS berkas_insert_validator ON public.berkas_verifikasi;
DROP POLICY IF EXISTS berkas_update_validator ON public.berkas_verifikasi;
DROP POLICY IF EXISTS berkas_delete_forbidden ON public.berkas_verifikasi;
DROP POLICY IF EXISTS berkas_select_authed ON public.berkas_verifikasi;
CREATE POLICY berkas_select_authed ON public.berkas_verifikasi
  FOR SELECT TO authenticated
  USING (public.app_has_role('validator', 'admin', 'pimpinan'));

-- 4. Fungsi lama diganti
DROP FUNCTION IF EXISTS public.terbitkan_berkas(uuid);
DROP FUNCTION IF EXISTS public.verifikasi_berkas(text);
DROP FUNCTION IF EXISTS public.compute_berkas_hash(uuid, uuid, uuid, timestamptz);
DROP FUNCTION IF EXISTS public.compute_berkas_hash(uuid);

-- 5. Hash snapshot (deterministik, per komponen)
CREATE FUNCTION public.compute_berkas_hash(p_kejadian_id uuid)
RETURNS text
LANGUAGE plpgsql STABLE
SET search_path = ''
AS $$
DECLARE
  v_ref uuid;
  v_selamat bigint;
  v_komp text;
BEGIN
  SELECT k.ref_versi_id, k.nilai_aset_diselamatkan
    INTO v_ref, v_selamat
  FROM public.kejadian k
  WHERE k.id = p_kejadian_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT string_agg(
           concat_ws(':',
             c.id::text,
             c.keputusan::text,
             COALESCE(c.nilai_final::text, '-'),
             COALESCE(c.validator::text, '-'),
             COALESCE(to_char(c.tanggal_validasi AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'), '-')
           ), ',' ORDER BY c.id)
    INTO v_komp
  FROM public.komponen_kerugian c
  WHERE c.kejadian_id = p_kejadian_id;

  RETURN encode(
    sha256(convert_to(
      concat_ws('|',
        p_kejadian_id::text,
        COALESCE(v_ref::text, '-'),
        COALESCE(v_selamat::text, '-'),
        COALESCE(v_komp, '-')
      ), 'UTF8')),
    'hex');
END $$;
REVOKE ALL ON FUNCTION public.compute_berkas_hash(uuid) FROM PUBLIC, anon, authenticated;

-- 6. Terbitkan berkas
CREATE FUNCTION public.terbitkan_berkas(p_kejadian_id uuid)
RETURNS TABLE (id uuid, nomor_berkas text, token text, status text, diterbitkan_pada timestamptz)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_uid uuid := auth.uid();
  v_status text;
  v_setuju boolean;
  v_hash text;
  v_aktif_id uuid;
  v_aktif_hash text;
  v_tahun int;
  v_urut int;
  v_nomor text;
  v_token text;
  v_id uuid;
  v_terbit timestamptz;
BEGIN
  IF v_uid IS NULL OR NOT public.app_has_role('validator', 'admin') THEN
    RAISE EXCEPTION 'peran_tidak_diizinkan' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(872340);

  SELECT k.status::text, (k.persetujuan_korban_pada IS NOT NULL)
    INTO v_status, v_setuju
  FROM public.kejadian k
  WHERE k.id = p_kejadian_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'kejadian_tidak_ditemukan' USING ERRCODE = '22023';
  END IF;
  IF v_status NOT IN ('divalidasi', 'ditutup') THEN
    RAISE EXCEPTION 'kejadian_belum_tervalidasi' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.komponen_kerugian c WHERE c.kejadian_id = p_kejadian_id) THEN
    RAISE EXCEPTION 'kejadian_tanpa_komponen' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.komponen_kerugian c
             WHERE c.kejadian_id = p_kejadian_id
               AND c.keputusan::text = 'ditaksir'
               AND (c.nilai_final IS NULL OR c.validator IS NULL OR c.tanggal_validasi IS NULL)) THEN
    RAISE EXCEPTION 'komponen_belum_final' USING ERRCODE = '22023';
  END IF;

  v_hash := public.compute_berkas_hash(p_kejadian_id);
  IF v_hash IS NULL THEN
    RAISE EXCEPTION 'hash_gagal' USING ERRCODE = '22023';
  END IF;

  SELECT bv.id, bv.snapshot_hash
    INTO v_aktif_id, v_aktif_hash
  FROM public.berkas_verifikasi bv
  WHERE bv.kejadian_id = p_kejadian_id AND bv.status = 'aktif';

  IF v_aktif_id IS NOT NULL THEN
    IF v_aktif_hash = v_hash THEN
      RETURN QUERY
        SELECT bv.id, bv.nomor_berkas, bt.token, bv.status, bv.diterbitkan_pada
        FROM public.berkas_verifikasi bv
        JOIN public.berkas_token bt ON bt.berkas_id = bv.id
        WHERE bv.id = v_aktif_id;
      RETURN;
    END IF;
    UPDATE public.berkas_verifikasi bv
       SET status = 'dibatalkan',
           dibatalkan_pada = now(),
           alasan_batal = 'Digantikan berkas baru karena data berubah',
           updated_at = now()
     WHERE bv.id = v_aktif_id;
  END IF;

  v_tahun := EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Jakarta'))::int;
  SELECT COALESCE(MAX(split_part(bv.nomor_berkas, '-', 4)::int), 0) + 1
    INTO v_urut
  FROM public.berkas_verifikasi bv
  WHERE bv.nomor_berkas LIKE ('DPKP-AL-' || v_tahun::text || '-%');
  v_nomor := 'DPKP-AL-' || v_tahun::text || '-' || lpad(v_urut::text, 4, '0');

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  INSERT INTO public.berkas_verifikasi AS bv
    (kejadian_id, nomor_berkas, snapshot_hash, status, diterbitkan_oleh, tampilkan_nilai)
  VALUES
    (p_kejadian_id, v_nomor, v_hash, 'aktif', v_uid, v_setuju)
  RETURNING bv.id, bv.diterbitkan_pada INTO v_id, v_terbit;

  INSERT INTO public.berkas_token (berkas_id, token) VALUES (v_id, v_token);

  RETURN QUERY SELECT v_id, v_nomor, v_token, 'aktif'::text, v_terbit;
END $$;
REVOKE ALL ON FUNCTION public.terbitkan_berkas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.terbitkan_berkas(uuid) TO authenticated;

-- 7. Verifikasi publik
CREATE FUNCTION public.verifikasi_berkas(p_token text)
RETURNS TABLE (
  nomor_berkas text, status text, diterbitkan_pada timestamptz, tanggal_validasi timestamptz,
  peran_validator text, hash_cocok boolean,
  total_nilai_min bigint, total_nilai_final bigint, total_nilai_max bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_kej uuid;
  v_snap text;
  v_tampil boolean;
  v_status text;
  v_nomor text;
  v_terbit timestamptz;
  v_tgl timestamptz;
  v_cocok boolean;
  v_min bigint;
  v_fin bigint;
  v_max bigint;
BEGIN
  IF p_token IS NULL OR length(p_token) <> 64 THEN
    RETURN QUERY SELECT NULL::text, 'tidak_ditemukan'::text, NULL::timestamptz, NULL::timestamptz,
                        NULL::text, NULL::boolean, NULL::bigint, NULL::bigint, NULL::bigint;
    RETURN;
  END IF;

  SELECT bv.kejadian_id, bv.snapshot_hash, (k.persetujuan_korban_pada IS NOT NULL),
         bv.status, bv.nomor_berkas, bv.diterbitkan_pada
    INTO v_kej, v_snap, v_tampil, v_status, v_nomor, v_terbit
  FROM public.berkas_token bt
  JOIN public.berkas_verifikasi bv ON bv.id = bt.berkas_id
  JOIN public.kejadian k ON k.id = bv.kejadian_id
  WHERE bt.token = p_token;

  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::text, 'tidak_ditemukan'::text, NULL::timestamptz, NULL::timestamptz,
                        NULL::text, NULL::boolean, NULL::bigint, NULL::bigint, NULL::bigint;
    RETURN;
  END IF;

  SELECT max(c.tanggal_validasi) INTO v_tgl
  FROM public.komponen_kerugian c WHERE c.kejadian_id = v_kej;

  v_cocok := COALESCE(v_snap IS NOT NULL AND v_snap = public.compute_berkas_hash(v_kej), false);

  IF v_tampil AND v_status = 'aktif' AND v_cocok THEN
    SELECT sum(c.nilai_min), sum(c.nilai_final), sum(c.nilai_max)
      INTO v_min, v_fin, v_max
    FROM public.komponen_kerugian c
    WHERE c.kejadian_id = v_kej AND c.keputusan::text = 'ditaksir';
  END IF;

  RETURN QUERY SELECT v_nomor, v_status, v_terbit, v_tgl, 'Validator DPKP'::text, v_cocok, v_min, v_fin, v_max;
END $$;
REVOKE ALL ON FUNCTION public.verifikasi_berkas(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verifikasi_berkas(text) TO anon, authenticated;

-- 8. Pembatalan otomatis saat record keluar dari status tervalidasi
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT t.tgname FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
           WHERE t.tgrelid = 'public.kejadian'::regclass AND NOT t.tgisinternal
             AND p.proname = 'batal_berkas_jika_dikembalikan' LOOP
    EXECUTE format('DROP TRIGGER %I ON public.kejadian', r.tgname);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS trg_batal_berkas ON public.kejadian;

CREATE OR REPLACE FUNCTION public.batal_berkas_jika_dikembalikan()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF OLD.status::text IN ('divalidasi', 'ditutup') AND NEW.status::text NOT IN ('divalidasi', 'ditutup') THEN
    UPDATE public.berkas_verifikasi bv
       SET status = 'dibatalkan', dibatalkan_pada = now(),
           alasan_batal = 'Record dikembalikan', updated_at = now()
     WHERE bv.kejadian_id = NEW.id AND bv.status = 'aktif';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.batal_berkas_jika_dikembalikan() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_batal_berkas
AFTER UPDATE OF status ON public.kejadian
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION public.batal_berkas_jika_dikembalikan();
