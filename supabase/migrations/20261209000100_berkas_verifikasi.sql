-- Add persetujuan_korban_pada to kejadian table if not exists
ALTER TABLE kejadian
ADD COLUMN IF NOT EXISTS persetujuan_korban_pada timestamptz null;

COMMENT ON COLUMN kejadian.persetujuan_korban_pada IS 'Timestamp when victim/family approved the loss assessment. Null = not approved. Used to determine if loss values can be published in public verification.';

-- Create berkas_verifikasi table for published verified documents
CREATE TABLE IF NOT EXISTS berkas_verifikasi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kejadian_id uuid NOT NULL REFERENCES kejadian(id) ON DELETE CASCADE,
  nomor_berkas text NOT NULL UNIQUE,
  token text NOT NULL UNIQUE,
  snapshot_hash text NOT NULL,
  status text NOT NULL CHECK (status IN ('aktif', 'dibatalkan')),
  diterbitkan_oleh uuid NOT NULL REFERENCES profiles(id),
  diterbitkan_pada timestamptz NOT NULL DEFAULT now(),
  dibatalkan_pada timestamptz null,
  alasan_batal text null,
  tampilkan_nilai boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE berkas_verifikasi IS 'Published verified documents (berkas terverifikasi) for incidents with completed validation. Each document has a unique token for public QR verification.';
COMMENT ON COLUMN berkas_verifikasi.nomor_berkas IS 'Human-readable document number format: DPKP-AL-YYYY-NNNN (auto-generated)';
COMMENT ON COLUMN berkas_verifikasi.token IS 'Random unique token (64 hex chars) for QR code and public verification';
COMMENT ON COLUMN berkas_verifikasi.snapshot_hash IS 'SHA-256 hash of snapshot at publication time for integrity verification';
COMMENT ON COLUMN berkas_verifikasi.tampilkan_nilai IS 'Whether to show loss values in public verification (true only if persetujuan_korban_pada IS NOT NULL)';

-- Index for kejadian_id lookups
CREATE INDEX IF NOT EXISTS berkas_kejadian_idx ON berkas_verifikasi(kejadian_id);

-- Index for token lookups (public verification)
CREATE INDEX IF NOT EXISTS berkas_token_idx ON berkas_verifikasi(token);

-- Index for nomor_berkas lookups
CREATE INDEX IF NOT EXISTS berkas_nomor_idx ON berkas_verifikasi(nomor_berkas);

-- Unique index to enforce max one active berkas per kejadian
CREATE UNIQUE INDEX IF NOT EXISTS berkas_kejadian_aktif_uk
  ON berkas_verifikasi(kejadian_id)
  WHERE status = 'aktif';

-- Enable RLS on berkas_verifikasi
ALTER TABLE berkas_verifikasi ENABLE ROW LEVEL SECURITY;

-- Drop existing policies (idempotent)
DROP POLICY IF EXISTS berkas_select_authed ON berkas_verifikasi;
DROP POLICY IF EXISTS berkas_insert_validator ON berkas_verifikasi;
DROP POLICY IF EXISTS berkas_update_validator ON berkas_verifikasi;
DROP POLICY IF EXISTS berkas_delete_forbidden ON berkas_verifikasi;

-- Policy: Authenticated users (Validator/Admin/Pimpinan) can SELECT their own or any
CREATE POLICY berkas_select_authed ON berkas_verifikasi
FOR SELECT
TO authenticated
USING (
  diterbitkan_oleh = auth.uid()
  OR app_has_role('validator', 'admin', 'pimpinan')
);

-- Policy: Only Validator/Admin can INSERT
CREATE POLICY berkas_insert_validator ON berkas_verifikasi
FOR INSERT
TO authenticated
WITH CHECK (
  app_has_role('validator', 'admin')
  AND diterbitkan_oleh = auth.uid()
);

-- Policy: Only Validator/Admin who published can UPDATE
CREATE POLICY berkas_update_validator ON berkas_verifikasi
FOR UPDATE
TO authenticated
USING (
  app_has_role('validator', 'admin')
  AND diterbitkan_oleh = auth.uid()
)
WITH CHECK (
  app_has_role('validator', 'admin')
  AND diterbitkan_oleh = auth.uid()
);

-- No DELETE allowed via RLS; must use RPC or trigger
CREATE POLICY berkas_delete_forbidden ON berkas_verifikasi
FOR DELETE
TO authenticated
USING (false);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION touch_berkas_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS berkas_update_timestamp ON berkas_verifikasi;
CREATE TRIGGER berkas_update_timestamp
BEFORE UPDATE ON berkas_verifikasi
FOR EACH ROW
EXECUTE FUNCTION touch_berkas_updated_at();

-- Audit trail for berkas_verifikasi
DROP TRIGGER IF EXISTS berkas_audit ON berkas_verifikasi;
CREATE TRIGGER berkas_audit
AFTER INSERT OR UPDATE OR DELETE ON berkas_verifikasi
FOR EACH ROW
EXECUTE FUNCTION audit_row();
