-- Compute deterministic SHA-256 hash of a berkas snapshot
-- Used to verify data integrity at verification time
CREATE OR REPLACE FUNCTION compute_berkas_hash(
  p_kejadian_id uuid,
  p_ref_versi_id uuid,
  p_validator_id uuid,
  p_tanggal_validasi timestamptz
) RETURNS text
LANGUAGE plpgsql
IMMUTABLE
STRICT
AS $$
DECLARE
  v_canon_text text;
  v_komponens text;
BEGIN
  -- Build canonical text: kejadian_id | ref_versi | validator | tanggal | komponen hashes (sorted by id)
  -- This ensures the same input always produces the same hash
  SELECT string_agg(
    id::text || ':' || COALESCE(nilai_final::text, 'null'),
    ',' ORDER BY id
  )
  INTO v_komponens
  FROM komponen_kerugian
  WHERE kejadian_id = p_kejadian_id;

  v_canon_text := p_kejadian_id::text || '|' ||
                  p_ref_versi_id::text || '|' ||
                  p_validator_id::text || '|' ||
                  p_tanggal_validasi::text || '|' ||
                  COALESCE(v_komponens, '');

  -- Compute SHA-256 and return as hex string
  RETURN encode(
    sha256(convert_to(v_canon_text, 'UTF8')),
    'hex'
  );
END $$;

COMMENT ON FUNCTION compute_berkas_hash(uuid, uuid, uuid, timestamptz) IS
'Deterministic SHA-256 hash of snapshot: kejadian_id, ref_versi_id, validator_id, tanggal_validasi, and all komponens (sorted by id with nilai_final). Returns 64-char hex string.';
