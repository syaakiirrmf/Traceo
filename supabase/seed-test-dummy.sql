-- TRACEO -- TEST DUMMY RECORD
-- Jalankan dalam Supabase SQL Editor

DO $$
DECLARE
  v_user_id UUID;
  v_fasiliti_id UUID;
BEGIN
  SELECT id INTO v_user_id FROM users LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE NOTICE 'Tiada pengguna.';
    RETURN;
  END IF;

  INSERT INTO fasiliti (
    kod_rujukan, kategori, pembiaya_modal, nama_peminjam,
    jumlah_pembiayaan, tarikh_mula,
    ringkasan_cagaran, nilai_cagaran,
    kadar_dividen, tunggakan_dividen, caj_lewat, bayaran_tambahan,
    jumlah_tunggakan_semasa, status_fasiliti,
    catatan_am, dicipta_oleh
  )
  VALUES (
    'TEST-999',
    'jv_syarikat',
    'BANK TEST DUMMY',
    'SYARIKAT TEST KPI SDN BHD',
    500000.00,
    '2024-01-01',
    'CAGARAN TEST',
    200000.00,
    '5,000/BULAN',
    10000.00, 0.00, 0.00,
    10000.00,
    'tertunggak',
    'Dummy untuk test KPI dashboard linkage',
    v_user_id
  )
  RETURNING id INTO v_fasiliti_id;

  RAISE NOTICE 'Dummy TEST-999 berjaya dimasukkan. ID: %', v_fasiliti_id;
END $$;
