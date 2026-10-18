import { describe, expect, it } from 'vitest'
import {
  buildPerubahan,
  formatAuditValue,
  describeAudit,
  auditEntityHref,
  snippet,
} from '@/lib/audit-describe'

describe('buildPerubahan', () => {
  it('kesan medan berubah sahaja', () => {
    const out = buildPerubahan(
      { status_fasiliti: 'aktif', nama_peminjam: 'Ali', jumlah_pembiayaan: 1000 },
      { status_fasiliti: 'tertunggak', nama_peminjam: 'Ali', jumlah_pembiayaan: 1000 },
      ['status_fasiliti', 'nama_peminjam', 'jumlah_pembiayaan']
    )
    expect(Object.keys(out)).toEqual(['status_fasiliti'])
    expect(out.status_fasiliti).toEqual({ dari: 'aktif', ke: 'tertunggak' })
  })
  it('anggap angka string dan number sama ("1000.00" vs 1000)', () => {
    const out = buildPerubahan(
      { jumlah_pembiayaan: '1000.00' },
      { jumlah_pembiayaan: 1000 },
      ['jumlah_pembiayaan']
    )
    expect(out).toEqual({})
  })
  it('anggap null dan string kosong sama', () => {
    const out = buildPerubahan({ catatan_am: null }, { catatan_am: '' }, ['catatan_am'])
    expect(out).toEqual({})
  })
  it('normalisasi kosong kepada null dalam diff', () => {
    const out = buildPerubahan({ penama_aset: 'ALI' }, { penama_aset: '' }, ['penama_aset'])
    expect(out.penama_aset).toEqual({ dari: 'ALI', ke: null })
  })
  it('abaikan medan tiada dalam selepas', () => {
    const out = buildPerubahan({ a: 1 }, {}, ['a'])
    expect(out).toEqual({})
  })
  it('berjaya banding perubahan pengguna dengan USER_DIFF_FIELDS', () => {
    const out = buildPerubahan(
      { nama: 'Ali', emel: 'ali@old.com', peranan: 'viewer' },
      { nama: 'Ali Baba', emel: 'ali@new.com', peranan: 'admin' },
      ['nama', 'emel', 'peranan']
    )
    expect(out).toEqual({
      nama: { dari: 'Ali', ke: 'Ali Baba' },
      emel: { dari: 'ali@old.com', ke: 'ali@new.com' },
      peranan: { dari: 'viewer', ke: 'admin' },
    })
  })
})

describe('formatAuditValue', () => {
  it('format wang', () => {
    expect(formatAuditValue('jumlah_pembiayaan', 1000000)).toContain('1,000,000')
  })
  it('label enum status', () => {
    expect(formatAuditValue('status_fasiliti', 'tindakan_guaman')).toBe('Legal action')
  })
  it('null jadi —', () => {
    expect(formatAuditValue('catatan_am', null)).toBe('—')
    expect(formatAuditValue('catatan_am', '')).toBe('—')
  })
  it('potong teks panjang', () => {
    expect(formatAuditValue('catatan', 'x'.repeat(300))).toMatch(/…$/)
  })
})

describe('describeAudit', () => {
  it('ayat ringkas dengan identiti dan kiraan perubahan', () => {
    const s = describeAudit('edit_fasiliti', 'Ahmad', {
      kod_rujukan: 'JV-001',
      perubahan: { status_fasiliti: { dari: 'aktif', ke: 'tertunggak' } },
    })
    expect(s).toBe('Ahmad updated the facility — JV-001 (1 fields changed)')
  })
  it('tukar_kata_laluan menghasilkan ayat yang betul', () => {
    const s = describeAudit('tukar_kata_laluan', 'Siti', { emel: 'siti@example.com' })
    expect(s).toBe('Siti changed password — siti@example.com')
  })
  it('fallback tindakan tidak dikenali', () => {
    expect(describeAudit('alien_x', 'Ahmad', null)).toBe('Ahmad performed alien_x')
  })
})

describe('auditEntityHref', () => {
  it('fasiliti ke detail', () => {
    expect(auditEntityHref('fasiliti', 'abc', {})).toEqual({
      href: '/dashboard/fasiliti/abc',
      label: 'View facility',
    })
  })
  it('susulan ikut id induk', () => {
    expect(auditEntityHref('susulan', 's1', { fasiliti_id: 'f1' })).toEqual({
      href: '/dashboard/fasiliti/f1',
      label: 'View facility',
    })
    expect(auditEntityHref('susulan', 's1', { tanah_id: 't1' })).toEqual({
      href: '/dashboard/tanah-jv/t1',
      label: 'View land lot',
    })
    expect(auditEntityHref('susulan', 's1', {})).toBeNull()
  })
  it('pengguna ke senarai users', () => {
    expect(auditEntityHref('user', 'u1', {})).toEqual({
      href: '/dashboard/users',
      label: 'View users',
    })
  })
})

describe('snippet', () => {
  it('potong dan kembalikan null untuk kosong', () => {
    expect(snippet(null)).toBeNull()
    expect(snippet('  ')).toBeNull()
    expect(snippet('x'.repeat(300), 200)?.length).toBeLessThanOrEqual(203)
  })
})
