import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import * as XLSX from 'xlsx'

// Tiada override superadmin dalam ujian — guna matriks peranan statik.
vi.mock('@/lib/auth/access-control', async () => {
  const { hasPermission } = await import('@/lib/auth/permissions')
  return {
    checkFeatureAccess: async (_id: string, role: string, key: string) =>
      hasPermission(role as never, key as never),
  }
})

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))

import { GET as exportGet } from '@/app/api/export/fasiliti/route'
import { createClient } from '@/lib/supabase/server'

interface FromChain {
  select: Mock
  eq: Mock
  in: Mock
  or?: Mock
  order: Mock
  limit?: Mock
  insert: Mock
  single: Mock
  maybeSingle: Mock
}

function makeFrom() {
  const chain: Record<string, FromChain> = {}
  const fromFn = vi.fn((table: string) => {
    if (!chain[table]) {
      chain[table] = {
        select: vi.fn(),
        eq: vi.fn(),
        in: vi.fn(),
        order: vi.fn(),
        limit: vi.fn(),
        insert: vi.fn(),
        single: vi.fn(),
        maybeSingle: vi.fn(),
      }
      for (const key of Object.keys(chain[table]) as Array<keyof FromChain>) {
        if (key !== 'select' && key !== 'limit') {
          chain[table][key] = vi.fn(function (this: unknown) {
            return this
          })
        }
      }
      chain[table].limit = vi.fn(function (this: unknown) {
        return this
      })
    }
    return chain[table]
  })
  return { fromFn, chain }
}

function mockRpc() {
  return vi.fn(async () => ({ error: null }))
}

describe('GET /api/export/fasiliti', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const fasilitiRow = {
    kod_rujukan: 'JV-001',
    kategori: 'jv_syarikat',
    nama_peminjam: 'Acme Sdn Bhd',
    pembiaya_modal: 'Bank Test',
    jumlah_pembiayaan: 1000000,
    jumlah_tunggakan_semasa: 50000,
    status_fasiliti: 'tertunggak',
    tarikh_mula: '2024-01-01',
    tarikh_tamat: '2026-01-01',
    ringkasan_cagaran: 'Land',
    catatan_am: 'Note',
  }

  it('returns 401 when unauthenticated', async () => {
    const supabase = {
      auth: { getClaims: vi.fn(async () => ({ data: { claims: null } })) },
    }
    ;(createClient as Mock).mockResolvedValue(supabase)
    const res = await exportGet()
    expect(res.status).toBe(401)
    expect((await res.json()).error).toBe('Unauthorized')
  })

  it('returns 403 for pegawai_susulan with no assigned facilities', async () => {
    const supabase = {
      auth: { getClaims: vi.fn(async () => ({ data: { claims: { sub: 'u1' } } })) },
      from: vi.fn((table: string) => {
        if (table === 'users') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn(async () => ({
              data: { id: 'u1', peranan: 'pegawai_susulan' },
            })),
          }
        }
        if (table === 'fasiliti_pegawai') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            order: vi.fn().mockReturnThis(),
            insert: vi.fn().mockReturnThis(),
            single: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockReturnThis(),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          insert: vi.fn().mockReturnThis(),
          single: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockReturnThis(),
        }
      }),
    }
    ;(createClient as Mock).mockResolvedValue(supabase)
    const res = await exportGet()
    expect(res.status).toBe(403)
  })

  it('generates an xlsx file for an admin user', async () => {
    const { fromFn, chain } = makeFrom()
    chain.users = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn(async () => ({ data: { id: 'u1', peranan: 'admin' } })),
      maybeSingle: vi.fn().mockReturnThis(),
    }
    chain.fasiliti = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(async () => ({ data: [fasilitiRow] })),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
    }
    chain.log_audit = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      insert: vi.fn(async () => ({ error: null })),
      single: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
    }

    const supabase = {
      auth: { getClaims: vi.fn(async () => ({ data: { claims: { sub: 'u1' } } })) },
      from: fromFn,
      rpc: mockRpc(),
    }
    ;(createClient as Mock).mockResolvedValue(supabase)

    const res = await exportGet()
    expect(res.status).toBe(200)
    const contentType = res.headers.get('content-type')
    expect(contentType).toContain('spreadsheetml')

    const buffer = Buffer.from(await res.arrayBuffer())
    const wb = XLSX.read(buffer, { type: 'buffer' })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const json = XLSX.utils.sheet_to_json(sheet)
    expect(json).toHaveLength(1)
    expect(json[0]).toMatchObject({
      'Reference Code': 'JV-001',
      Category: 'Company JV',
      Status: 'Overdue',
      'Financing (RM)': 1000000,
      'Arrears (RM)': 50000,
    })
  })

  it('exports Tanah sheet when kategori=tanah_lot', async () => {
    const { fromFn, chain } = makeFrom()
    chain.users = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn(async () => ({ data: { id: 'u1', peranan: 'admin' } })),
      maybeSingle: vi.fn().mockReturnThis(),
    }
    chain.fasiliti = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(async () => ({ data: [] })),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
    }
    chain.tanah_jv = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(async () => ({
        data: [
          {
            no_lot: 'LOT 1979',
            tempat: 'Gemencheh',
            bandar_mukim: 'Mukim Tuk Jamal',
            daerah: 'Tampin',
            negeri: 'Negeri Sembilan',
            no_hak_milik: 'GM 1837',
            luas_meter_persegi: 1000,
            anggaran_nilaian: 400000,
            tarikh_daftar: '2024-05-01',
            catatan: 'Nota tanah',
          },
        ],
      })),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
    }
    chain.log_audit = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      insert: vi.fn(async () => ({ error: null })),
      single: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
    }

    const supabase = {
      auth: { getClaims: vi.fn(async () => ({ data: { claims: { sub: 'u1' } } })) },
      from: fromFn,
      rpc: mockRpc(),
    }
    ;(createClient as Mock).mockResolvedValue(supabase)

    const req = new Request('http://localhost/api/export/fasiliti?kategori=tanah_lot')
    const res = await exportGet(req as never)
    expect(res.status).toBe(200)

    const buffer = Buffer.from(await res.arrayBuffer())
    const wb = XLSX.read(buffer, { type: 'buffer' })
    // Helaian Facility tiada bila filter tanah_lot; helaian Tanah wajib ada
    expect(wb.SheetNames).toEqual(['Tanah'])
    const json = XLSX.utils.sheet_to_json(wb.Sheets['Tanah'])
    expect(json).toHaveLength(1)
    expect(json[0]).toMatchObject({
      'No. Lot': 'LOT 1979',
      State: 'Negeri Sembilan',
      'Value (RM)': 400000,
    })
  })

  it('returns 404 when no data', async () => {
    const { fromFn, chain } = makeFrom()
    chain.users = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn(async () => ({ data: { id: 'u1', peranan: 'admin' } })),
      maybeSingle: vi.fn().mockReturnThis(),
    }
    chain.fasiliti = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(async () => ({ data: null })),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
    }
    chain.fasiliti.order.mockReturnThis()
    const supabase = {
      auth: { getClaims: vi.fn(async () => ({ data: { claims: { sub: 'u1' } } })) },
      from: fromFn,
      rpc: mockRpc(),
    }
    ;(createClient as Mock).mockResolvedValue(supabase)

    const res = await exportGet()
    expect(res.status).toBe(404)
  })
})
