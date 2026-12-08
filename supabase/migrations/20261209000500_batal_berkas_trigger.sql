-- Trigger to automatically cancel active berkas if kejadian leaves divalidasi/ditutup status
-- This prevents publishing stale data when record is revised
CREATE OR REPLACE FUNCTION batal_berkas_jika_dikembalikan()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- If kejadian leaves divalidasi or ditutup status, cancel any active berkas
  IF OLD.status IN ('divalidasi', 'ditutup')
     AND NEW.status NOT IN ('divalidasi', 'ditutup')
  THEN
    UPDATE berkas_verifikasi
    SET
      status = 'dibatalkan',
      dibatalkan_pada = NOW(),
      alasan_batal = 'Record dikembalikan'
    WHERE kejadian_id = NEW.id
      AND status = 'aktif';

    -- Log cancellation to audit_log
    INSERT INTO audit_log (tabel, record_id, aksi, user_id, nilai_baru)
    SELECT
      'berkas_verifikasi',
      berkas_verifikasi.id,
      'BATAL_BERKAS',
      auth.uid(),
      jsonb_build_object('alasan', 'Record dikembalikan')
    FROM berkas_verifikasi
    WHERE kejadian_id = NEW.id
      AND status = 'dibatalkan'
      AND dibatalkan_pada >= now() - INTERVAL '1 second';
  END IF;

  RETURN NEW;
END $$;

COMMENT ON FUNCTION batal_berkas_jika_dikembalikan() IS
'Auto-cancel active berkas when kejadian leaves divalidasi/ditutup status. Prevents showing stale data when record is returned for revision.';

-- Drop trigger if exists (idempotent)
DROP TRIGGER IF EXISTS batal_berkas_saat_kejadian_dikembalikan ON kejadian;

-- Create trigger on kejadian status changes
CREATE TRIGGER batal_berkas_saat_kejadian_dikembalikan
AFTER UPDATE OF status ON kejadian
FOR EACH ROW
EXECUTE FUNCTION batal_berkas_jika_dikembalikan();
