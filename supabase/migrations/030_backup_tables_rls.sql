-- 030: Tutup RLS advisor errors pada table backup manual.
-- Table *_backup_20260913 dicipta di luar migrations dan tidak digunakan oleh
-- app. Supabase Advisor flag "RLS disabled in public" untuk setiap satu.
-- Enable RLS tanpa policy + revoke akses API; service_role masih boleh baca.
-- Selamat dijalankan pada DB baharu yang tiada table backup (skip jika tiada).

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'fasiliti_backup_20260913',
    'fasiliti_pegawai_backup_20260913',
    'lampiran_backup_20260913',
    'log_audit_backup_20260913',
    'susulan_backup_20260913',
    'tanah_jv_backup_20260913'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END
$$;
