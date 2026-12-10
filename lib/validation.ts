import 'server-only'

import { z } from 'zod'
import { jumlahDividen } from '@/lib/dividen'

// ─── Kongsi ──────────────────────────────────────────────────────────────────

const uuid = z.uuid('Invalid ID')
const tarikh = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)')
const wang = z.coerce
  .number()
  .min(0, 'Value cannot be negative')
  .max(999_999_999_999, 'Value is too large')

export const KATEGORI = ['jv_syarikat', 'jv_tanah', 'pinjaman_individu'] as const
export const STATUS_FASILITI = ['aktif', 'tertunggak', 'tindakan_guaman', 'selesai'] as const
// Cara selesai: bayaran_penuh (bayar habis biasa) vs melalui_aset (cagaran dah
// jadi aset — pindah milik kepada penama / dijual). NULL = belum selesai atau
// rekod selesai legasi sebelum pembezaan ini wujud.
export const CARA_SELESAI = ['bayaran_penuh', 'melalui_aset'] as const
export const PERANAN = ['admin', 'pengurus', 'pegawai_susulan', 'viewer'] as const

// ─── Fasiliti ────────────────────────────────────────────────────────────────

export const penerimaDividenSchema = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value ?? []
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  },
  z
    .array(
      z.object({
        nama: z.string().trim().min(1, 'Recipient name is required').max(200),
        bulanan: z
          .number()
          .min(0)
          .max(999_999_999_999)
          .refine((n) => Math.round(n * 100) / 100 === n, 'Use at most 2 decimal places'),
        bulan: z.number().int().min(1).max(120),
        jumlah_override: z
          .number()
          .min(0)
          .max(999_999_999_999)
          .refine((n) => Math.round(n * 100) / 100 === n, 'Use at most 2 decimal places')
          .nullable()
          .default(null),
      })
    )
    .max(100, 'Maximum 100 recipients')
    .refine((rows) => {
      const total = jumlahDividen(rows)
      return (
        total.dividen_bulanan < 10_000_000_000_000 &&
        total.jumlah_dividen_tempoh < 10_000_000_000_000
      )
    }, 'Combined recipient amount is too large')
)

const fasilitiBase = z.object({
  kategori: z.enum(KATEGORI, 'Invalid category'),
  pembiaya_modal: z.string().trim().min(1, 'Capital funder is required').max(200),
  nama_peminjam: z.string().trim().min(1, 'Borrower name is required').max(200),
  jumlah_pembiayaan: wang,
  tarikh_mula: tarikh,
  tarikh_tamat: z.union([tarikh, z.literal(''), z.null()]).transform((v) => v || null),
  ringkasan_cagaran: z.string().trim().max(2000).default(''),
  nilai_cagaran: z
    .union([z.coerce.number().min(0), z.literal(''), z.nan(), z.null()])
    .transform((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)),
  // Legacy input compatibility; save actions ignore manual balance values.
  jumlah_tunggakan_semasa: z
    .preprocess(
      (v) => (v === '' || v === null || v === undefined ? undefined : v),
      z.coerce
        .number()
        .min(0, 'Value cannot be negative')
        .max(999_999_999_999, 'Value is too large')
        .optional()
    )
    .transform((v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)),
  status_fasiliti: z.enum(STATUS_FASILITI, 'Invalid status'),
  cara_selesai: z
    .union([z.enum(CARA_SELESAI), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v ? (v as (typeof CARA_SELESAI)[number]) : null)),
  catatan_am: z.string().trim().max(5000).nullable().default(null),
  kadar_dividen: z.string().trim().max(2000).nullable().default(null),
  perkongsian_keuntungan: wang.default(0),
  tunggakan_dividen: wang.default(0),
  caj_lewat: wang.default(0),
  bayaran_tambahan: wang.default(0),
  // JV1/JV3: structured dividend period. Total is auto-computed from
  // monthly × months on the client, but still stored as an editable value.
  penerima_dividen: penerimaDividenSchema,
  dividen_bulanan: wang.default(0),
  tempoh_dividen_bulan: z
    .preprocess(
      (v) => (v === '' || v === null || v === undefined ? undefined : v),
      z.coerce
        .number()
        .int('Period must be a whole number of months')
        .min(1, 'Period must be at least 1 month')
        .max(120, 'Period must be at most 120 months')
        .optional()
    )
    .transform((v) => (typeof v === 'number' && Number.isInteger(v) ? v : null)),
  jumlah_dividen_tempoh: wang.default(0),
  penama_aset: z.string().trim().max(200).nullable().default(null),
  status_pindahmilik: z.string().trim().max(200).nullable().default(null),
  nama_kontraktor: z.string().trim().max(200).nullable().default(null),
  harga_jualan: z.string().trim().max(200).nullable().default(null),
  tahun_projek: z
    .union([z.coerce.number().int().min(1900).max(2100), z.literal(''), z.nan(), z.null()])
    .transform((v) => (typeof v === 'number' && Number.isInteger(v) ? v : null)),
  pegawai_ids: z.array(uuid).max(20, 'Maximum 20 officers').default([]),
})

export const fasilitiSchema = fasilitiBase.superRefine((v, ctx) => {
  if (v.tarikh_tamat && v.tarikh_tamat < v.tarikh_mula) {
    ctx.addIssue({
      code: 'custom',
      message: 'End date must be after start date',
      path: ['tarikh_tamat'],
    })
  }
})

export type FasilitiInput = z.infer<typeof fasilitiSchema>

// ─── Waived by MD ────────────────────────────────────────────────────────────
// Pengecualian oleh MD: jumlah + sebab wajib bersama. Jumlah > 0 mesti ada
// sebab (supaya setiap waiver boleh diaudit siapa/kenapa). Dihantar sebagai
// medan berasingan dari fasilitiSchema supaya borang tambah tidak perlu
// menyentuhnya — hanya edit yang guna.
export const waiveMdSchema = z
  .object({
    jumlah_waive_md: wang.default(0),
    sebab_waive_md: z
      .string()
      .trim()
      .max(500, 'Reason must be at most 500 characters')
      .nullable()
      .default(null),
  })
  .superRefine((v, ctx) => {
    if (v.jumlah_waive_md > 0 && !v.sebab_waive_md) {
      ctx.addIssue({
        code: 'custom',
        message: 'Reason is required when a waiver amount is present',
        path: ['sebab_waive_md'],
      })
    }
  })

export type WaiveMdInput = z.infer<typeof waiveMdSchema>

// ─── Susulan ─────────────────────────────────────────────────────────────────

const todayStr = () => new Date().toISOString().slice(0, 10)

export const susulanSchema = z.object({
  tarikh_susulan: tarikh.refine((v) => v <= todayStr(), 'Follow-up date cannot be in the future'),
  catatan: z
    .string()
    .trim()
    .min(1, 'Note is required')
    .max(5000, 'Note must be at most 5000 characters'),
})

export const BAYARAN_JENIS = ['modal', 'dividen', 'caj_lewat', 'lain', 'na'] as const
export const BAYARAN_KAEDAH = ['internet_banking', 'tunai', 'cek', 'lain'] as const

export const bayaranSchema = z.object({
  tarikh_bayar: tarikh.refine((v) => v <= todayStr(), 'Payment date cannot be in the future'),
  jumlah: z.coerce
    .number()
    .min(0.01, 'Amount must be greater than 0')
    .max(999_999_999_999, 'Value is too large'),
  jenis: z.enum(BAYARAN_JENIS),
  kaedah_bayaran: z
    .union([z.enum(BAYARAN_KAEDAH), z.literal(''), z.null()])
    .transform((v) => (v ? v : null))
    .default(null),
  kaedah_bayaran_lain: z
    .string()
    .trim()
    .max(200, 'Method details must be at most 200 characters')
    .nullable()
    .default(null),
  catatan: z
    .string()
    .trim()
    .max(1000, 'Remark must be at most 1000 characters')
    .nullable()
    .default(null),
}).superRefine((v, ctx) => {
  if (v.kaedah_bayaran === 'lain' && !v.kaedah_bayaran_lain) {
    ctx.addIssue({
      code: 'custom',
      message: 'Please specify the payment method',
      path: ['kaedah_bayaran_lain'],
    })
  }
})

export type BayaranInput = z.infer<typeof bayaranSchema>

// ─── Perbelanjaan projek ─────────────────────────────────────────────────────
// Rekod duit keluar dulu untuk projek/JV. Baki nak suruh JV bayar =
// jumlah_keluar − jumlah_bayar (dikira di app, tidak disimpan).
// Bayar tidak boleh melebihi keluar — lebihan = data salah.
export const perbelanjaanSchema = z
  .object({
    tarikh: tarikh.refine((v) => v <= todayStr(), 'Date cannot be in the future'),
    perkara: z
      .string()
      .trim()
      .min(1, 'Item is required')
      .max(500, 'Item must be at most 500 characters'),
    jumlah_keluar: z.coerce
      .number()
      .min(0.01, 'Outgoing amount must be greater than 0')
      .max(999_999_999_999, 'Value is too large'),
    jumlah_bayar: z.coerce
      .number()
      .min(0, 'Paid amount cannot be negative')
      .max(999_999_999_999, 'Value is too large')
      .default(0),
    catatan: z
      .string()
      .trim()
      .max(1000, 'Remark must be at most 1000 characters')
      .nullable()
      .default(null),
  })
  .superRefine((v, ctx) => {
    if (v.jumlah_bayar > v.jumlah_keluar) {
      ctx.addIssue({
        code: 'custom',
        message: 'Paid amount cannot exceed outgoing amount',
        path: ['jumlah_bayar'],
      })
    }
  })

export type PerbelanjaanInput = z.infer<typeof perbelanjaanSchema>

export type SusulanInput = z.infer<typeof susulanSchema>

// ─── Tanah JV ────────────────────────────────────────────────────────────────

export const tanahSchema = z.object({
  negeri: z.string().trim().min(1, 'State is required').max(100),
  daerah: z.string().trim().min(1, 'District is required').max(100),
  bandar_mukim: z.string().trim().min(1, 'Town/mukim is required').max(100),
  tempat: z.string().trim().min(1, 'Place is required').max(200),
  no_lot: z.string().trim().min(1, 'Lot no. is required').max(100),
  tarikh_daftar: z.union([tarikh, z.literal(''), z.null()]).transform((v) => v || null),
  no_hak_milik: z.string().trim().max(100).nullable().default(null),
  luas_meter_persegi: z
    .union([z.coerce.number().min(0).max(999_999_999), z.literal(''), z.nan(), z.null()])
    .transform((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)),
  anggaran_nilaian: z
    .union([z.coerce.number().min(0).max(999_999_999_999), z.literal(''), z.nan(), z.null()])
    .transform((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)),
  catatan: z.string().trim().max(5000).nullable().default(null),
})

export type TanahInput = z.infer<typeof tanahSchema>

// ─── Pengguna ────────────────────────────────────────────────────────────────

/** Peranan yang boleh diberi dari app — superadmin sengaja tidak termasuk. */
export const perananSchema = z.enum(PERANAN, 'Invalid role')

export const ciptaPenggunaSchema = z.object({
  emel: z.email('Invalid email').max(200),
  nama: z.string().trim().min(3, 'Name must be at least 3 characters').max(200),
  peranan: perananSchema,
})

export const kemaskiniPenggunaSchema = ciptaPenggunaSchema.extend({ id: uuid })

export const pegawaiIdsSchema = z.array(uuid).max(20, 'Maximum 20 officers')

// ─── Pembantu FormData ───────────────────────────────────────────────────────

/** Ambil string dari FormData (null jika tiada). */
export function fd(formData: FormData, key: string): string | null {
  const v = formData.get(key)
  if (typeof v === 'string') return v
  return null
}

/** Validate + throw Error mesra dengan mesej pertama. */
export function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown): T {
  const res = schema.safeParse(data)
  if (res.success) return res.data
  const first = res.error.issues[0]
  throw new Error(first?.message ?? 'Invalid input')
}
