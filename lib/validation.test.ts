import { describe, expect, it } from 'vitest'
import {
  fasilitiSchema,
  susulanSchema,
  tanahSchema,
  ciptaPenggunaSchema,
  waiveMdSchema,
  perbelanjaanSchema,
  bayaranSchema,
} from '@/lib/validation'

const fasilitiValid = {
  kategori: 'jv_syarikat',
  pembiaya_modal: 'Bank Test',
  nama_peminjam: 'Acme Sdn Bhd',
  jumlah_pembiayaan: '1000000',
  tarikh_mula: '2024-01-01',
  tarikh_tamat: '2026-01-01',
  ringkasan_cagaran: '',
  nilai_cagaran: '',
  jumlah_tunggakan_semasa: '',
  status_fasiliti: 'aktif',
  catatan_am: null,
  kadar_dividen: null,
  perkongsian_keuntungan: '0',
  tunggakan_dividen: '0',
  caj_lewat: '0',
  bayaran_tambahan: '0',
  dividen_bulanan: '0',
  tempoh_dividen_bulan: '',
  jumlah_dividen_tempoh: '0',
  penama_aset: null,
  status_pindahmilik: null,
  nama_kontraktor: null,
  harga_jualan: null,
  tahun_projek: '',
  pegawai_ids: [],
}

describe('fasilitiSchema', () => {
  it('accepts valid input', () => {
    expect(fasilitiSchema.safeParse(fasilitiValid).success).toBe(true)
  })
  it('rejects invalid kategori', () => {
    const r = fasilitiSchema.safeParse({ ...fasilitiValid, kategori: 'alien' })
    expect(r.success).toBe(false)
  })
  it('rejects negative financing', () => {
    const r = fasilitiSchema.safeParse({ ...fasilitiValid, jumlah_pembiayaan: '-5' })
    expect(r.success).toBe(false)
  })
  it('rejects tarikh_tamat before tarikh_mula', () => {
    const r = fasilitiSchema.safeParse({
      ...fasilitiValid,
      tarikh_mula: '2026-01-01',
      tarikh_tamat: '2024-01-01',
    })
    expect(r.success).toBe(false)
  })
  it('rejects invalid pegawai uuid', () => {
    const r = fasilitiSchema.safeParse({ ...fasilitiValid, pegawai_ids: ['not-a-uuid'] })
    expect(r.success).toBe(false)
  })
  it('accepts cara_selesai values and normalises blank to null', () => {
    const ok = fasilitiSchema.safeParse({ ...fasilitiValid, cara_selesai: 'melalui_aset' })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.cara_selesai).toBe('melalui_aset')
    const blank = fasilitiSchema.safeParse({ ...fasilitiValid, cara_selesai: '' })
    expect(blank.success).toBe(true)
    if (blank.success) expect(blank.data.cara_selesai).toBeNull()
  })
  it('rejects invalid cara_selesai', () => {
    const r = fasilitiSchema.safeParse({ ...fasilitiValid, cara_selesai: 'alien' })
    expect(r.success).toBe(false)
  })
  it('accepts long kadar_dividen text (legacy PL-018 record is 317 chars)', () => {
    const r = fasilitiSchema.safeParse({ ...fasilitiValid, kadar_dividen: 'x'.repeat(317) })
    expect(r.success).toBe(true)
  })
  it('rejects kadar_dividen over 2000 chars', () => {
    const r = fasilitiSchema.safeParse({ ...fasilitiValid, kadar_dividen: 'x'.repeat(2001) })
    expect(r.success).toBe(false)
  })
  it('accepts structured dividend with 6 or 12 month period', () => {
    for (const tempoh of ['6', '12']) {
      const r = fasilitiSchema.safeParse({
        ...fasilitiValid,
        dividen_bulanan: '10000',
        tempoh_dividen_bulan: tempoh,
        jumlah_dividen_tempoh: '120000',
      })
      expect(r.success).toBe(true)
      if (r.success) {
        expect(r.data.dividen_bulanan).toBe(10000)
        expect(r.data.tempoh_dividen_bulan).toBe(Number(tempoh))
        expect(r.data.jumlah_dividen_tempoh).toBe(120000)
      }
    }
  })
  it('normalises blank dividend period to null', () => {
    const r = fasilitiSchema.safeParse({ ...fasilitiValid, tempoh_dividen_bulan: '' })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.tempoh_dividen_bulan).toBeNull()
  })
  it('rejects dividend period outside 1..120 months', () => {
    for (const tempoh of ['0', '-3', '121']) {
      const r = fasilitiSchema.safeParse({ ...fasilitiValid, tempoh_dividen_bulan: tempoh })
      expect(r.success).toBe(false)
    }
  })
})

describe('susulanSchema', () => {
  it('accepts valid input', () => {
    expect(
      susulanSchema.safeParse({ tarikh_susulan: '2024-05-01', catatan: 'Lawatan tapak' }).success
    ).toBe(true)
  })
  it('rejects future date', () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    expect(susulanSchema.safeParse({ tarikh_susulan: tomorrow, catatan: 'x' }).success).toBe(false)
  })
  it('rejects empty catatan', () => {
    expect(susulanSchema.safeParse({ tarikh_susulan: '2024-05-01', catatan: '  ' }).success).toBe(
      false
    )
  })
})

describe('tanahSchema', () => {
  it('accepts valid input', () => {
    expect(
      tanahSchema.safeParse({
        negeri: 'Selangor',
        daerah: 'Petaling',
        bandar_mukim: 'Damansara',
        tempat: 'Seksyen 13',
        no_lot: '12345',
        tarikh_daftar: '',
        no_hak_milik: null,
        luas_meter_persegi: '500',
        anggaran_nilaian: '',
        catatan: null,
      }).success
    ).toBe(true)
  })
  it('rejects missing no_lot', () => {
    expect(
      tanahSchema.safeParse({
        negeri: 'Selangor',
        daerah: 'Petaling',
        bandar_mukim: 'Damansara',
        tempat: 'Seksyen 13',
        no_lot: '',
        tarikh_daftar: '',
        no_hak_milik: null,
        luas_meter_persegi: '',
        anggaran_nilaian: '',
        catatan: null,
      }).success
    ).toBe(false)
  })
})

describe('waiveMdSchema', () => {
  it('accepts zero amount without reason', () => {
    const r = waiveMdSchema.safeParse({ jumlah_waive_md: '', sebab_waive_md: null })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.jumlah_waive_md).toBe(0)
  })
  it('accepts amount with reason', () => {
    const r = waiveMdSchema.safeParse({ jumlah_waive_md: '5000', sebab_waive_md: 'MD waived caj lewat' })
    expect(r.success).toBe(true)
  })
  it('rejects amount without reason', () => {
    const r = waiveMdSchema.safeParse({ jumlah_waive_md: '5000', sebab_waive_md: '' })
    expect(r.success).toBe(false)
  })
  it('rejects negative amount', () => {
    const r = waiveMdSchema.safeParse({ jumlah_waive_md: '-5', sebab_waive_md: 'x' })
    expect(r.success).toBe(false)
  })
  it('rejects reason over 500 chars', () => {
    const r = waiveMdSchema.safeParse({ jumlah_waive_md: '100', sebab_waive_md: 'x'.repeat(501) })
    expect(r.success).toBe(false)
  })
})

describe('perbelanjaanSchema', () => {
  const valid = {
    tarikh: '2024-05-01',
    perkara: 'Baiki bumbung',
    jumlah_keluar: '10000',
    jumlah_bayar: '3000',
    catatan: null,
  }
  it('accepts valid input', () => {
    expect(perbelanjaanSchema.safeParse(valid).success).toBe(true)
  })
  it('accepts zero bayar (belum dibayar langsung)', () => {
    const r = perbelanjaanSchema.safeParse({ ...valid, jumlah_bayar: '' })
    expect(r.success).toBe(true)
  })
  it('rejects bayar melebihi keluar', () => {
    const r = perbelanjaanSchema.safeParse({ ...valid, jumlah_keluar: '1000', jumlah_bayar: '1500' })
    expect(r.success).toBe(false)
  })
  it('rejects zero keluar', () => {
    const r = perbelanjaanSchema.safeParse({ ...valid, jumlah_keluar: '0' })
    expect(r.success).toBe(false)
  })
  it('rejects future date', () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    const r = perbelanjaanSchema.safeParse({ ...valid, tarikh: tomorrow })
    expect(r.success).toBe(false)
  })
  it('rejects empty perkara', () => {
    const r = perbelanjaanSchema.safeParse({ ...valid, perkara: '  ' })
    expect(r.success).toBe(false)
  })
})

describe('bayaranSchema', () => {
  const valid = {
    tarikh_bayar: '2024-05-01',
    jumlah: '5000',
    jenis: 'dividen',
    kaedah_bayaran: 'internet_banking',
    kaedah_bayaran_lain: null,
    catatan: null,
  }
  it('accepts valid input', () => {
    expect(bayaranSchema.safeParse(valid).success).toBe(true)
  })
  it('accepts empty method', () => {
    expect(bayaranSchema.safeParse({ ...valid, kaedah_bayaran: '' }).success).toBe(true)
  })
  it('rejects Others without details', () => {
    const r = bayaranSchema.safeParse({
      ...valid,
      kaedah_bayaran: 'lain',
      kaedah_bayaran_lain: '',
    })
    expect(r.success).toBe(false)
  })
  it('accepts Others with details', () => {
    const r = bayaranSchema.safeParse({
      ...valid,
      kaedah_bayaran: 'lain',
      kaedah_bayaran_lain: 'E-wallet',
    })
    expect(r.success).toBe(true)
  })
  it('rejects details longer than 200 characters', () => {
    const r = bayaranSchema.safeParse({
      ...valid,
      kaedah_bayaran: 'lain',
      kaedah_bayaran_lain: 'x'.repeat(201),
    })
    expect(r.success).toBe(false)
  })
})

describe('ciptaPenggunaSchema', () => {
  it('accepts valid input', () => {
    expect(
      ciptaPenggunaSchema.safeParse({ emel: 'a@b.com', nama: 'Ali Baba', peranan: 'viewer' })
        .success
    ).toBe(true)
  })
  it('rejects bad email and role', () => {
    expect(
      ciptaPenggunaSchema.safeParse({ emel: 'bukan-emel', nama: 'Al', peranan: 'god' }).success
    ).toBe(false)
  })
})
