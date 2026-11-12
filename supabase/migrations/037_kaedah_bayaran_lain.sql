-- =============================================================
-- Migration 037: Butiran kaedah bayaran "Others"
-- Disimpan hanya bila kaedah_bayaran = 'lain'.
-- =============================================================
BEGIN;

ALTER TABLE public.bayaran ADD COLUMN IF NOT EXISTS kaedah_bayaran_lain text;

ALTER TABLE public.bayaran DROP CONSTRAINT IF EXISTS bayaran_kaedah_bayaran_lain_check;
ALTER TABLE public.bayaran ADD CONSTRAINT bayaran_kaedah_bayaran_lain_check
  CHECK (
    kaedah_bayaran_lain IS NULL+-
    OR char_length(kaedah_bayaran_lain) BETWEEN 1 AND 200
  );

COMMIT;
