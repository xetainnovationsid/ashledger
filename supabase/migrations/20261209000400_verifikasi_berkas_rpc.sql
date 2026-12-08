-- Public RPC to verify a published berkas via token
-- Can be called by anonymous users
-- Returns ONLY whitelisted columns: nomor_berkas, status, diterbitkan_pada,
-- tanggal_validasi, peran_validator, hash_cocok, and loss values (if tampilkan_nilai)
DROP FUNCTION IF EXISTS public.verifikasi_berkas(text);
CREATE OR REPLACE FUNCTION verifikasi_berkas(p_token text)
RETURNS TABLE(
  nomor_berkas text,
  status text,
  diterbitkan_pada timestamptz,
  tanggal_validasi timestamptz,
  peran_validator text,
  hash_cocok boolean,
  total_nilai_min bigint,
  total_nilai_tengah bigint,
  total_nilai_max bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bv_id uuid;
  v_kejadian_id uuid;
  v_snapshot_hash text;
  v_hash_baru text;
  v_tampilkan_nilai boolean;
  v_ref_versi uuid;
  v_validator uuid;
  v_tanggal_validasi timestamptz;
  v_min_total bigint := 0;
  v_mid_total bigint := 0;
  v_max_total bigint := 0;
BEGIN
  -- Find berkas by token (WITHOUT RLS, using SECURITY DEFINER)
  SELECT
    id,
    kejadian_id,
    snapshot_hash,
    tampilkan_nilai
  INTO
    v_bv_id,
    v_kejadian_id,
    v_snapshot_hash,
    v_tampilkan_nilai
  FROM berkas_verifikasi
  WHERE token = p_token
  LIMIT 1;

  -- Token not found: return "not found" status
  IF NOT FOUND THEN
    RETURN QUERY SELECT
      'tidak_ditemukan'::text,
      'tidak_ditemukan'::text,
      NULL::timestamptz,
      NULL::timestamptz,
      NULL::text,
      NULL::boolean,
      NULL::bigint,
      NULL::bigint,
      NULL::bigint;
    RETURN;
  END IF;

  -- Get kejadian & validator info (bypassing RLS)
  SELECT
    ref_versi_id,
    validator,
    tanggal_validasi
  INTO
    v_ref_versi,
    v_validator,
    v_tanggal_validasi
  FROM kejadian
  WHERE id = v_kejadian_id;

  -- Recompute hash with current state
  v_hash_baru := compute_berkas_hash(
    v_kejadian_id,
    v_ref_versi,
    v_validator,
    v_tanggal_validasi
  );

  -- Compute total loss values ONLY if tampilkan_nilai = true
  IF v_tampilkan_nilai THEN
    SELECT
      COALESCE(SUM(nilai_min), 0),
      COALESCE(SUM((nilai_min + nilai_max) / 2), 0),
      COALESCE(SUM(nilai_max), 0)
    INTO
      v_min_total,
      v_mid_total,
      v_max_total
    FROM komponen_kerugian
    WHERE kejadian_id = v_kejadian_id
      AND nilai_final IS NOT NULL;
  END IF;

  -- Return only whitelisted columns
  RETURN QUERY SELECT
    bv.nomor_berkas,
    bv.status,
    bv.diterbitkan_pada,
    v_tanggal_validasi,
    'Validator DPKP'::text,                    -- Fixed role label (no personal name)
    (v_snapshot_hash = v_hash_baru),          -- Boolean: hash unchanged?
    v_min_total,
    v_mid_total,
    v_max_total
  FROM berkas_verifikasi bv
  WHERE bv.id = v_bv_id;
END $$;

COMMENT ON FUNCTION verifikasi_berkas(text) IS
'Public verification RPC: check a published berkas by token. Returns ONLY: nomor_berkas, status, diterbitkan_pada, tanggal_validasi, peran_validator (fixed label), hash_cocok, and total loss values (only if tampilkan_nilai). No personal data, addresses, photos, or coordinates.';

-- Permissions: allow anonymous to call
REVOKE ALL ON FUNCTION verifikasi_berkas(text) FROM authenticated, public;
GRANT EXECUTE ON FUNCTION verifikasi_berkas(text) TO public;
