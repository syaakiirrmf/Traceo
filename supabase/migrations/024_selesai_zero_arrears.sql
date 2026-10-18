-- =============================================================
-- Migration 024: Zero arrears for already-completed facilities
-- Selesai = cleared. Rows completed before the zero-on-selesai app rule
-- (buildFasilitiPayload) still carry leftover arrears, which inflates
-- dashboard/export totals. One-off cleanup; going forward the app layer
-- forces jumlah_tunggakan_semasa = 0 whenever status is selesai.
-- Component columns (A/B/C/D) are kept for audit — only the live
-- arrears figure is cleared.
-- =============================================================

UPDATE fasiliti
SET jumlah_tunggakan_semasa = 0,
    dikemaskini_pada = NOW()
WHERE status_fasiliti = 'selesai'
  AND jumlah_tunggakan_semasa <> 0;
