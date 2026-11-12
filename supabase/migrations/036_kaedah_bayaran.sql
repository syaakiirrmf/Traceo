-- =============================================================
-- Migration 036: Kaedah bayaran untuk rekod bayaran
-- Nilai: internet_banking | tunai | cek | lain
-- NULL dibenarkan untuk rekod lama yang belum ada kaedah.
-- =============================================================
BEGIN;

ALTER TABLE public.bayaran ADD COLUMN IF NOT EXISTS kaedah_bayaran text;

ALTER TABLE public.bayaran DROP CONSTRAINT IF EXISTS bayaran_kaedah_bayaran_check;
ALTER TABLE public.bayaran ADD CONSTRAINT bayaran_kaedah_bayaran_check
  CHECK (
    kaedah_bayaran IS NULL
    OR kaedah_bayaran IN ('internet_banking', 'tunai', 'cek', 'lain')
  );

COMMIT;
