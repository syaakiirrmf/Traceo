-- =============================================================
-- Migration 031: Dashboard metrics RPC
-- Traceo — JV Facility & Chronology Management System
--
-- Sebelum ini dashboard fetch SEMUA baris fasiliti + tanah_jv ke
-- server, kemudian kira di JavaScript pada setiap navigation. Kos
-- meningkat linear dengan jumlah rekod dan payload RSC membengkak.
--
-- Fungsi ini mengira semua agregat dashboard dalam SATU query SQL
-- (SECURITY INVOKER — RLS fasiliti/tanah_jv kekal berkuat kuasa).
-- =============================================================

-- Index sokongan untuk agregat dashboard.
CREATE INDEX IF NOT EXISTS idx_fasiliti_kategori_status
  ON public.fasiliti(kategori, status_fasiliti);
CREATE INDEX IF NOT EXISTS idx_fasiliti_dicipta_pada
  ON public.fasiliti(dicipta_pada);
CREATE INDEX IF NOT EXISTS idx_fasiliti_pembiaya_modal
  ON public.fasiliti(pembiaya_modal);

CREATE OR REPLACE FUNCTION public.dashboard_metrics(p_kategori text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH filtered AS (
    SELECT *
    FROM public.fasiliti
    WHERE p_kategori IS NULL OR kategori::text = p_kategori
  ),
  base AS (
    SELECT
      f.*,
      CASE
        WHEN f.status_fasiliti = 'selesai' THEN 0::numeric
        ELSE greatest(
          0::numeric,
          f.jumlah_tunggakan_semasa - coalesce(f.jumlah_waive_md, 0)
        )
      END AS effective_arrears
    FROM filtered f
  ),
  totals AS (
    SELECT
      coalesce(sum(jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(effective_arrears), 0) AS tunggakan,
      count(*)::int AS jumlah
    FROM base
  ),
  status_counts AS (
    SELECT status_fasiliti::text AS status, count(*)::int AS count
    FROM base
    GROUP BY status_fasiliti
  ),
  status_by_kategori AS (
    SELECT
      kategori::text AS kategori,
      count(*) FILTER (WHERE status_fasiliti = 'aktif')::int AS aktif,
      count(*) FILTER (WHERE status_fasiliti = 'tertunggak')::int AS tertunggak,
      count(*) FILTER (WHERE status_fasiliti = 'tindakan_guaman')::int AS tindakan_guaman,
      count(*) FILTER (WHERE status_fasiliti = 'selesai')::int AS selesai
    FROM base
    GROUP BY kategori
  ),
  categories AS (
    SELECT
      kategori::text AS kategori,
      count(*)::int AS count,
      coalesce(sum(jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(effective_arrears), 0) AS tunggakan
    FROM base
    GROUP BY kategori
  ),
  overdue AS (
    SELECT
      id,
      kod_rujukan,
      nama_peminjam,
      pembiaya_modal,
      jumlah_pembiayaan,
      kategori::text AS kategori,
      jumlah_tunggakan_semasa,
      jumlah_waive_md,
      status_fasiliti::text AS status_fasiliti,
      effective_arrears
    FROM base
    WHERE status_fasiliti IN ('tertunggak', 'tindakan_guaman')
    ORDER BY effective_arrears DESC, kod_rujukan
    LIMIT 5
  ),
  financiers AS (
    SELECT
      coalesce(nullif(trim(pembiaya_modal), ''), 'Not Specified') AS nama,
      count(*)::int AS count,
      coalesce(sum(jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(effective_arrears), 0) AS tunggakan
    FROM base
    GROUP BY 1
    ORDER BY pembiayaan DESC
    LIMIT 5
  ),
  months AS (
    SELECT generate_series(
      date_trunc('month', now()) - interval '11 months',
      date_trunc('month', now()),
      interval '1 month'
    ) AS month_start
  ),
  monthly AS (
    SELECT
      m.month_start,
      count(b.id)::int AS count,
      coalesce(sum(b.jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(b.effective_arrears), 0) AS tunggakan
    FROM months m
    LEFT JOIN base b
      ON date_trunc('month', b.dicipta_pada) = m.month_start
    GROUP BY m.month_start
  ),
  land AS (
    SELECT coalesce(sum(anggaran_nilaian), 0) AS cagaran
    FROM public.tanah_jv
  )
  SELECT jsonb_build_object(
    'totals', (SELECT to_jsonb(t) FROM totals t),
    'statusCounts', (
      SELECT coalesce(jsonb_object_agg(status, count), '{}'::jsonb)
      FROM status_counts
    ),
    'statusByKategori', (
      SELECT coalesce(
        jsonb_agg(to_jsonb(s) ORDER BY s.kategori),
        '[]'::jsonb
      )
      FROM status_by_kategori s
    ),
    'categories', (
      SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.kategori), '[]'::jsonb)
      FROM categories c
    ),
    'overdue', (
      SELECT coalesce(
        jsonb_agg(to_jsonb(o) ORDER BY o.effective_arrears DESC, o.kod_rujukan),
        '[]'::jsonb
      )
      FROM overdue o
    ),
    'topFinanciers', (
      SELECT coalesce(jsonb_agg(to_jsonb(f) ORDER BY f.pembiayaan DESC), '[]'::jsonb)
      FROM financiers f
    ),
    'monthlyTrend', (
      SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.month_start), '[]'::jsonb)
      FROM monthly m
    ),
    'totalCagaran', (SELECT cagaran FROM land)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.dashboard_metrics(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dashboard_metrics(text) TO authenticated;
