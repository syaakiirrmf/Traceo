-- =============================================================
-- Migration 026b: Jadual bayaran (dikodkan semula)
--
-- Jadual `bayaran` asalnya dicipta terus di Supabase Dashboard dan tidak
-- pernah ada dalam repo, jadi DB tidak boleh dibina semula dari migration.
-- Fail ini dinamakan 026b supaya disusun SELEPAS 026 dan SEBELUM 034
-- (trigger baki fasiliti dalam 034 bergantung pada jadual ini).
--
-- Selamat pada DB live sedia ada: IF NOT EXISTS sahaja, tiada perubahan data.
-- Kolum kaedah_bayaran / kaedah_bayaran_lain ditambah oleh 036 / 037.
-- Polisi RLS muktamad ditetapkan dalam 038_fix_bayaran_rls_harga_jualan.sql.
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.bayaran (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fasiliti_id         UUID NOT NULL REFERENCES public.fasiliti(id) ON DELETE CASCADE,
  tarikh_bayar        DATE NOT NULL,
  jumlah              NUMERIC(15,2) NOT NULL CHECK (jumlah > 0),
  jenis               TEXT NOT NULL CHECK (jenis IN ('modal', 'dividen', 'caj_lewat', 'lain', 'na')),
  catatan             TEXT NULL,
  dicatat_oleh        UUID NOT NULL REFERENCES public.users(id),
  dicipta_pada        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dikemaskini_pada    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS bayaran_fasiliti_idx ON public.bayaran (fasiliti_id);

ALTER TABLE public.bayaran ENABLE ROW LEVEL SECURITY;

-- Polisi asas supaya jadual boleh digunakan sebelum 038 (binaan dari kosong).
DROP POLICY IF EXISTS "bayaran_select" ON public.bayaran;
CREATE POLICY "bayaran_select"
  ON public.bayaran FOR SELECT
  TO authenticated
  USING (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus', 'viewer')
    OR EXISTS (
      SELECT 1 FROM public.fasiliti_pegawai fp
      WHERE fp.fasiliti_id = bayaran.fasiliti_id
        AND fp.user_id = (SELECT get_current_user_id())
    )
  );

COMMIT;
