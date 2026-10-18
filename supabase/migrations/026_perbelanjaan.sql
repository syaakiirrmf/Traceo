-- =============================================================
-- Migration 026: Rekod perbelanjaan projek per fasiliti
-- Belanja syarikat yang keluar dulu untuk projek/JV (baiki, lawyer,
-- duti, dsb.) — nak tahu berapa keluar, berapa JV dah bayar balik,
-- dan baki nak suruh JV bayar (keluar − bayar, dikira di app).
-- RLS ikut pattern susulan: admin/pengurus/viewer + pegawai assigned;
-- tulis: admin/pengurus + pegawai assigned (rekod sendiri).
-- =============================================================

CREATE TABLE IF NOT EXISTS public.perbelanjaan (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fasiliti_id       UUID NOT NULL REFERENCES public.fasiliti(id) ON DELETE CASCADE,
  tarikh            DATE NOT NULL,
  perkara           TEXT NOT NULL CHECK (char_length(perkara) BETWEEN 1 AND 500),
  jumlah_keluar     NUMERIC NOT NULL CHECK (jumlah_keluar > 0),
  jumlah_bayar      NUMERIC NOT NULL DEFAULT 0 CHECK (jumlah_bayar >= 0),
  catatan           TEXT NULL,
  dicatat_oleh      UUID NOT NULL REFERENCES public.users(id),
  dicipta_pada      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dikemaskini_pada  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS perbelanjaan_fasiliti_idx
  ON public.perbelanjaan (fasiliti_id);

ALTER TABLE public.perbelanjaan ENABLE ROW LEVEL SECURITY;

-- ─── SELECT: admin/pengurus/viewer + pegawai assigned ─────────────────────
DROP POLICY IF EXISTS "perbelanjaan_select" ON public.perbelanjaan;
CREATE POLICY "perbelanjaan_select"
  ON public.perbelanjaan FOR SELECT
  TO authenticated
  USING (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus', 'viewer')
    OR EXISTS (
      SELECT 1 FROM public.fasiliti_pegawai fp
      WHERE fp.fasiliti_id = perbelanjaan.fasiliti_id
        AND fp.user_id = (SELECT get_current_user_id())
    )
  );

-- ─── INSERT: admin/pengurus + pegawai assigned ────────────────────────────
DROP POLICY IF EXISTS "perbelanjaan_insert" ON public.perbelanjaan;
CREATE POLICY "perbelanjaan_insert"
  ON public.perbelanjaan FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus')
    OR (
      (SELECT get_current_user_role()) = 'pegawai_susulan'
      AND EXISTS (
        SELECT 1 FROM public.fasiliti_pegawai fp
        WHERE fp.fasiliti_id = perbelanjaan.fasiliti_id
          AND fp.user_id = (SELECT get_current_user_id())
      )
    )
  );

-- ─── UPDATE: admin/pengurus + perekod sendiri ─────────────────────────────
DROP POLICY IF EXISTS "perbelanjaan_update" ON public.perbelanjaan;
CREATE POLICY "perbelanjaan_update"
  ON public.perbelanjaan FOR UPDATE
  TO authenticated
  USING (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus')
    OR (
      (SELECT get_current_user_role()) = 'pegawai_susulan'
      AND dicatat_oleh = (SELECT get_current_user_id())
    )
  )
  WITH CHECK (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus')
    OR (
      (SELECT get_current_user_role()) = 'pegawai_susulan'
      AND dicatat_oleh = (SELECT get_current_user_id())
    )
  );

-- ─── DELETE: admin/pengurus + perekod sendiri ─────────────────────────────
DROP POLICY IF EXISTS "perbelanjaan_delete" ON public.perbelanjaan;
CREATE POLICY "perbelanjaan_delete"
  ON public.perbelanjaan FOR DELETE
  TO authenticated
  USING (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus')
    OR (
      (SELECT get_current_user_role()) = 'pegawai_susulan'
      AND dicatat_oleh = (SELECT get_current_user_id())
    )
  );

-- ─── Superadmin bypass ────────────────────────────────────────────────────
DROP POLICY IF EXISTS "superadmin_bypass_perbelanjaan" ON public.perbelanjaan;
CREATE POLICY "superadmin_bypass_perbelanjaan"
  ON public.perbelanjaan
  FOR ALL
  TO authenticated
  USING ((SELECT get_current_user_role()) = 'superadmin')
  WITH CHECK ((SELECT get_current_user_role()) = 'superadmin');
