/**
 * Tunggakan efektif sesebuah fasiliti.
 *
 * Peraturan:
 * 1. Fasiliti berstatus `selesai` tidak menyumbang kepada jumlah tunggakan
 *    (selesai = cleared) — walaupun angka `jumlah_tunggakan_semasa` dalam DB
 *    masih berbaki (data lama sebelum peraturan zero-on-selesai).
 * 2. Amaun yang telah diweiverkan oleh Pengarah Urusan (`jumlah_waive_md`)
 *    ditolak daripada tunggakan semasa — hasilnya difloor pada 0 (tidak boleh
 *    negatif). Contoh: tunggakan RM4,000 + waiver MD RM4,000 → RM0.
 *
 * Semua kiraan JUMLAH mesti guna helper ini supaya total auto-tolak kes
 * yang dah completed atau dah diweiverkan. Paparan per-baris kekal baca
 * nilai DB terus.
 */
export function effectiveArrears(f: {
  status_fasiliti?: string | null
  jumlah_tunggakan_semasa?: number | string | null
  jumlah_waive_md?: number | string | null
}): number {
  if (f.status_fasiliti === 'selesai') return 0
  const gross = Number(f.jumlah_tunggakan_semasa) || 0
  const waived = Number(f.jumlah_waive_md) || 0
  return Math.max(0, gross - waived)
}
