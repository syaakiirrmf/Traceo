/**
 * Penerang audit trail — client-safe (pure functions, tiada import server).
 *
 * Dua kegunaan:
 *  1. Server actions: `buildPerubahan()` hasilkan diff medan {dari → ke}
 *     untuk disimpan dalam `butiran` log_audit (edit fasiliti/tanah/susulan).
 *  2. Modal audit (admin): `describeAudit()` ayat ringkas + `auditEntityHref()`
 *     pautan ke rekod + `formatAuditValue()` paparan mesra.
 */

export interface PerubahanMedan {
  medan: string
  label: string
  dari: unknown
  ke: unknown
}

export interface AuditInfoRow {
  label: string
  value: string
}

// ─── Field labels (English) ─────────────────────────────────────────────────

const FIELD_LABELS: Record<string, string> = {
  // Fasiliti
  kategori: 'Category',
  pembiaya_modal: 'Capital funder',
  nama_peminjam: 'Borrower name',
  jumlah_pembiayaan: 'Financing amount',
  tarikh_mula: 'Start date',
  tarikh_tamat: 'End date',
  ringkasan_cagaran: 'Collateral summary',
  nilai_cagaran: 'Collateral value',
  jumlah_tunggakan_semasa: 'Current arrears amount',
  status_fasiliti: 'Facility status',
  cara_selesai: 'Settlement method',
  catatan_am: 'General note',
  kadar_dividen: 'Dividend rate',
  perkongsian_keuntungan: 'Profit sharing',
  tunggakan_dividen: 'Dividend arrears',
  caj_lewat: 'Late charge',
  bayaran_tambahan: 'Additional payment',
  penerima_dividen: 'Dividend / profit sharing recipients',
  dividen_bulanan: 'Dividend / profit sharing per month',
  tempoh_dividen_bulan: 'Dividend period (months)',
  jumlah_dividen_tempoh: 'Dividend total for period',
  penama_aset: 'Asset nominee',
  status_pindahmilik: 'Transfer status',
  nama_kontraktor: 'Contractor name',
  harga_jualan: 'Sale price',
  tahun_projek: 'Project year',
  jumlah_waive_md: 'MD waiver amount',
  sebab_waive_md: 'Waiver reason',
  // Tanah
  negeri: 'State',
  daerah: 'District',
  bandar_mukim: 'Town/mukim',
  tempat: 'Place',
  no_lot: 'Lot no.',
  tarikh_daftar: 'Registration date',
  no_hak_milik: 'Title no.',
  luas_meter_persegi: 'Area (m²)',
  anggaran_nilaian: 'Estimated value',
  catatan: 'Note',
  // Susulan / bayaran / belanja / lampiran / pengguna
  tarikh_susulan: 'Follow-up date',
  tarikh_bayar: 'Payment date',
  tarikh: 'Date',
  jumlah: 'Amount',
  jumlah_keluar: 'Outgoing amount',
  jumlah_bayar: 'Paid amount',
  jenis: 'Type',
  kaedah_bayaran: 'Payment method',
  kaedah_bayaran_lain: 'Payment method details',
  perkara: 'Item',
  kod_rujukan: 'Reference code',
  nama_peminjam_label: 'Name',
  no_lot_label: 'Lot no.',
  status_kelulusan: 'Decision',
  keputusan: 'Decision',
  pegawai: 'Officer',
  nama: 'Name',
  emel: 'Email',
  peranan: 'Role',
  status: 'Status',
  filename: 'File',
  format: 'Format',
  lampiran_count: 'Attachments',
  fail: 'File',
}

const VALUE_LABELS: Record<string, string> = {
  aktif: 'Active',
  tertunggak: 'Overdue',
  tindakan_guaman: 'Legal action',
  selesai: 'Completed',
  jv_syarikat: 'Company JV',
  jv_tanah: 'Land JV',
  pinjaman_individu: 'Individual Loan',
  bayaran_penuh: 'Full payment',
  melalui_aset: 'Via asset',
  menunggu: 'Pending',
  diluluskan: 'Approved',
  ditolak: 'Rejected',
  admin: 'Admin',
  pengurus: 'Manager',
  pegawai_susulan: 'Follow-up officer',
  viewer: 'Viewer',
  superadmin: 'Superadmin',
  modal: 'Capital',
  dividen: 'Dividend',
  caj_lewat: 'Late charge',
  lain: 'Other',
  na: 'N/A',
  internet_banking: 'Internet Banking',
  tunai: 'Cash',
  cek: 'Cheque',
}

const MONEY_KEYS = new Set([
  'jumlah_pembiayaan',
  'nilai_cagaran',
  'jumlah_tunggakan_semasa',
  'perkongsian_keuntungan',
  'tunggakan_dividen',
  'caj_lewat',
  'bayaran_tambahan',
  'dividen_bulanan',
  'jumlah_dividen_tempoh',
  'jumlah_waive_md',
  'anggaran_nilaian',
  'jumlah',
  'jumlah_keluar',
  'jumlah_bayar',
])

export function fieldLabel(medan: string): string {
  return FIELD_LABELS[medan] ?? medan
}

export function formatAuditValue(medan: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  const str = String(value)
  if (VALUE_LABELS[str]) return VALUE_LABELS[str]
  if (MONEY_KEYS.has(medan)) {
    const n = Number(value)
    if (Number.isFinite(n)) {
      return new Intl.NumberFormat('ms-MY', {
        style: 'currency',
        currency: 'MYR',
        minimumFractionDigits: 2,
      }).format(n)
    }
  }
  if (str.length > 200) return str.slice(0, 200) + '…'
  return str
}

// ─── Diff builder (server actions) ───────────────────────────────────────

function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === ''
}

/** Samakan sebelum banding: angka ("1000.00" vs 1000) dan kosong (null/'') dikira sama. */
function sama(a: unknown, b: unknown): boolean {
  if (isEmpty(a) && isEmpty(b)) return true
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a ?? []) === JSON.stringify(b ?? [])
  const na = typeof a === 'number' ? a : typeof a === 'string' && a.trim() !== '' && Number.isFinite(Number(a)) ? Number(a) : NaN
  const nb = typeof b === 'number' ? b : typeof b === 'string' && b.trim() !== '' && Number.isFinite(Number(b)) ? Number(b) : NaN
  if (Number.isFinite(na) && Number.isFinite(nb)) return na === nb
  return String(a).trim() === String(b).trim()
}

export const FASILITI_DIFF_FIELDS = [
  'penerima_dividen',
  'kategori',
  'pembiaya_modal',
  'nama_peminjam',
  'jumlah_pembiayaan',
  'tarikh_mula',
  'tarikh_tamat',
  'ringkasan_cagaran',
  'nilai_cagaran',
  'status_fasiliti',
  'cara_selesai',
  'catatan_am',
  'kadar_dividen',
  'perkongsian_keuntungan',
  'tunggakan_dividen',
  'caj_lewat',
  'bayaran_tambahan',
  'dividen_bulanan',
  'tempoh_dividen_bulan',
  'jumlah_dividen_tempoh',
  'penama_aset',
  'status_pindahmilik',
  'nama_kontraktor',
  'harga_jualan',
  'tahun_projek',
  'jumlah_waive_md',
  'sebab_waive_md',
]

export const TANAH_DIFF_FIELDS = [
  'negeri',
  'daerah',
  'bandar_mukim',
  'tempat',
  'no_lot',
  'tarikh_daftar',
  'no_hak_milik',
  'luas_meter_persegi',
  'anggaran_nilaian',
  'catatan',
]

export const USER_DIFF_FIELDS = ['nama', 'emel', 'peranan']

/** Banding sebelum vs selepas — pulangkan senarai medan yang berubah (cap 20). */
export function buildPerubahan(
  sebelum: Record<string, unknown>,
  selepas: Record<string, unknown>,
  fields: string[],
  max = 20
): Record<string, { dari: unknown; ke: unknown }> {
  const out: Record<string, { dari: unknown; ke: unknown }> = {}
  for (const f of fields) {
    if (!(f in selepas)) continue
    const a = sebelum[f]
    const b = selepas[f]
    if (!sama(a, b)) {
      out[f] = { dari: isEmpty(a) ? null : a, ke: isEmpty(b) ? null : b }
      if (Object.keys(out).length >= max) break
    }
  }
  return out
}

/** Potong teks panjang untuk butiran (elak payload gergasi). */
export function snippet(v: unknown, n = 200): string | null {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  if (!s) return null
  return s.length > n ? s.slice(0, n) + '…' : s
}

// ─── Ringkasan ayat (modal admin) ──────────────────────────────────────────

const TINDAKAN_AYAT: Record<string, string> = {
  cipta_fasiliti: 'created a new facility',
  edit_fasiliti: 'updated the facility',
  padam_fasiliti: 'deleted the facility',
  kemaskini_pegawai: 'updated officer assignment',
  cipta_susulan: 'recorded a new follow-up',
  edit_susulan: 'updated the follow-up',
  padam_susulan: 'deleted the follow-up',
  lulus_susulan: 'decided the follow-up approval',
  cipta_tanah_jv: 'registered a new land lot',
  edit_tanah_jv: 'updated the land lot',
  padam_tanah_jv: 'deleted the land lot',
  cipta_pengguna: 'created a new user',
  kemaskini_pengguna: 'updated the user',
  kemaskini_status_pengguna: 'changed the user status',
  kemaskini_peranan: 'changed the user role',
  kemaskini_profil: 'updated own profile',
  tukar_kata_laluan: 'changed password',
  tambah_bayaran: 'recorded a payment',
  kemaskini_bayaran: 'corrected the payment record',
  padam_bayaran: 'deleted the payment record',
  tambah_perbelanjaan: 'recorded a project expense',
  kemaskini_perbelanjaan: 'corrected the expense record',
  padam_perbelanjaan: 'deleted the expense record',
  tambah_lampiran: 'uploaded an attachment',
  padam_lampiran: 'deleted the attachment',
  jana_kronologi: 'generated the chronology',
  eksport_excel: 'exported Excel',
  eksport_ringkasan: 'exported the summary',
}

export function describeAudit(
  tindakan: string,
  actorName: string,
  butiran: Record<string, unknown> | null
): string {
  const perbuatan = TINDAKAN_AYAT[tindakan] ?? `performed ${tindakan}`
  const b = butiran ?? {}
  const ident =
    (b.kod_rujukan as string) ||
    (b.no_lot ? `Lot ${(b.no_lot as string)}` : '') ||
    (b.nama as string) ||
    (b.emel as string) ||
    (b.perkara as string) ||
    ''
  let ayat = `${actorName} ${perbuatan}${ident ? ` — ${ident}` : ''}`
  const perubahan = b.perubahan as Record<string, { dari: unknown; ke: unknown }> | undefined
  const n = perubahan ? Object.keys(perubahan).length : 0
  if (n > 0) ayat += ` (${n} fields changed)`
  return ayat
}

// ─── Pautan ke rekod (modal admin) ─────────────────────────────────────────

export function auditEntityHref(
  entiti_jenis: string,
  entiti_id: string | null,
  butiran: Record<string, unknown> | null
): { href: string; label: string } | null {
  const b = butiran ?? {}
  if (entiti_jenis === 'fasiliti' && entiti_id) {
    return { href: `/dashboard/fasiliti/${entiti_id}`, label: 'View facility' }
  }
  if (entiti_jenis === 'tanah_jv' && entiti_id) {
    return { href: `/dashboard/tanah-jv/${entiti_id}`, label: 'View land lot' }
  }
  if (entiti_jenis === 'susulan') {
    const fid = b.fasiliti_id as string | undefined
    const tid = b.tanah_id as string | undefined
    if (fid) return { href: `/dashboard/fasiliti/${fid}`, label: 'View facility' }
    if (tid) return { href: `/dashboard/tanah-jv/${tid}`, label: 'View land lot' }
    return null
  }
  if (entiti_jenis === 'lampiran') {
    const fid = b.fasiliti_id as string | undefined
    const tid = b.tanah_id as string | undefined
    if (fid) return { href: `/dashboard/fasiliti/${fid}`, label: 'View facility' }
    if (tid) return { href: `/dashboard/tanah-jv/${tid}`, label: 'View land lot' }
    return null
  }
  if ((entiti_jenis === 'user' || entiti_jenis === 'users') && entiti_id) {
    return { href: '/dashboard/users', label: 'View users' }
  }
  return null
}
