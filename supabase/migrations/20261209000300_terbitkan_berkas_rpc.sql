-- RPC to publish a verified document for a validated incident
-- Only Validator/Admin can call this
DROP FUNCTION IF EXISTS public.terbitkan_berkas(uuid);
CREATE OR REPLACE FUNCTION terbitkan_berkas(p_kejadian_id uuid)
RETURNS TABLE(
  id uuid,
  nomor_berkas text,
  token text,
  status text,
  diterbitkan_pada timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_nomor text;
  v_token text;
  v_hash text;
  v_tahun int;
  v_nomor_urut int;
  v_ref_versi uuid;
  v_validator uuid;
  v_tanggal_validasi timestamptz;
  v_persetujuan boolean;
BEGIN
  -- Check role: only Validator or Admin
  IF NOT app_has_role('validator', 'admin') THEN
    RAISE EXCEPTION 'peran_tidak_diizinkan' USING errcode = '42501';
  END IF;

  -- Get kejadian data: must be divalidasi or ditutup
  SELECT
    status,
    ref_versi_id,
    validator,
    tanggal_validasi,
    (persetujuan_korban_pada IS NOT NULL)
  INTO
    v_tahun,
    v_ref_versi,
    v_validator,
    v_tanggal_validasi,
    v_persetujuan
  FROM kejadian
  WHERE id = p_kejadian_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'kejadian_tidak_ditemukan' USING errcode = '22023';
  END IF;

  -- Validate status: must be 'divalidasi' or 'ditutup'
  IF v_tahun NOT IN ('divalidasi', 'ditutup') THEN
    RAISE EXCEPTION 'kejadian_belum_tervalidasi' USING errcode = '22023';
  END IF;

  -- Check if active berkas already exists; if so, return it
  SELECT id INTO v_existing_id
  FROM berkas_verifikasi
  WHERE kejadian_id = p_kejadian_id AND status = 'aktif'
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RETURN QUERY
    SELECT
      berkas_verifikasi.id,
      berkas_verifikasi.nomor_berkas,
      berkas_verifikasi.token,
      berkas_verifikasi.status,
      berkas_verifikasi.diterbitkan_pada
    FROM berkas_verifikasi
    WHERE id = v_existing_id;
    RETURN;
  END IF;

  -- Generate nomor_berkas: DPKP-AL-YYYY-NNNN (auto-incremented per year)
  v_tahun := EXTRACT(YEAR FROM CURRENT_DATE)::int;

  SELECT COALESCE(MAX((substring(nomor_berkas, 10, 4))::int), 0) + 1
  INTO v_nomor_urut
  FROM berkas_verifikasi
  WHERE nomor_berkas LIKE 'DPKP-AL-' || v_tahun::text || '-%';

  v_nomor := 'DPKP-AL-' || v_tahun || '-' || LPAD(v_nomor_urut::text, 4, '0');

  -- Generate token: replace gen_random_uuid pairs to get 64 hex chars
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  -- Compute snapshot hash
  v_hash := compute_berkas_hash(
    p_kejadian_id,
    v_ref_versi,
    v_validator,
    v_tanggal_validasi
  );

  -- Insert new berkas
  INSERT INTO berkas_verifikasi (
    kejadian_id,
    nomor_berkas,
    token,
    snapshot_hash,
    status,
    diterbitkan_oleh,
    diterbitkan_pada,
    tampilkan_nilai
  ) VALUES (
    p_kejadian_id,
    v_nomor,
    v_token,
    v_hash,
    'aktif',
    auth.uid(),
    NOW(),
    v_persetujuan
  )
  RETURNING
    berkas_verifikasi.id,
    berkas_verifikasi.nomor_berkas,
    berkas_verifikasi.token,
    berkas_verifikasi.status,
    berkas_verifikasi.diterbitkan_pada
  INTO
    id,
    nomor_berkas,
    token,
    status,
    diterbitkan_pada;

  -- Log to audit_log
  INSERT INTO audit_log (tabel, record_id, aksi, user_id, nilai_baru, ref_versi_id)
  VALUES (
    'berkas_verifikasi',
    id,
    'TERBITKAN_BERKAS',
    auth.uid(),
    jsonb_build_object('nomor_berkas', v_nomor, 'token', v_token),
    v_ref_versi
  );

  RETURN NEXT;
END $$;

COMMENT ON FUNCTION terbitkan_berkas(uuid) IS
'Publish a verified document for a validated incident. Only Validator/Admin. Returns existing active berkas if one exists; creates new one otherwise. Sets tampilkan_nilai based on persetujuan_korban_pada.';

-- Permissions
REVOKE ALL ON FUNCTION terbitkan_berkas(uuid) FROM public;
GRANT EXECUTE ON FUNCTION terbitkan_berkas(uuid) TO authenticated;
