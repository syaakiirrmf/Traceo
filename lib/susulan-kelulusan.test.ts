import { describe, expect, it, vi } from 'vitest'
import { isAutoApprovedRole, putuskanSusulan } from '@/lib/susulan-kelulusan'

function mockClient(updateResult: { data: unknown; error: unknown }) {
  const select = vi.fn(async () => updateResult)
  const eq2 = vi.fn(() => ({ select }))
  const eq1 = vi.fn(() => ({ eq: eq2 }))
  const update = vi.fn(() => ({ eq: eq1 }))
  const insert = vi.fn(async () => ({ error: null }))
  const from = vi.fn((table: string) => (table === 'susulan' ? { update } : { insert }))
  return { client: { from } as never, update, eq1, eq2, select, insert }
}

describe('isAutoApprovedRole', () => {
  it('approves admin, superadmin and pengurus without review', () => {
    expect(isAutoApprovedRole('superadmin')).toBe(true)
    expect(isAutoApprovedRole('admin')).toBe(true)
    expect(isAutoApprovedRole('pengurus')).toBe(true)
  })
  it('requires approval for officers and viewers', () => {
    expect(isAutoApprovedRole('pegawai_susulan')).toBe(false)
    expect(isAutoApprovedRole('viewer')).toBe(false)
  })
})

describe('putuskanSusulan', () => {
  const args = {
    susulanId: 's1',
    keputusan: 'diluluskan' as const,
    approverId: 'u1',
    butiran: { fasiliti_id: 'f1' },
  }

  it('writes decision + audit and returns true', async () => {
    const m = mockClient({ data: [{ id: 's1' }], error: null })
    const decided = await putuskanSusulan(m.client, args)
    expect(decided).toBe(true)
    expect(m.update).toHaveBeenCalledWith({
      status_kelulusan: 'diluluskan',
      diluluskan_oleh: 'u1',
      diluluskan_pada: expect.any(String),
    })
    expect(m.insert).toHaveBeenCalledWith({
      user_id: 'u1',
      tindakan: 'lulus_susulan',
      entiti_jenis: 'susulan',
      entiti_id: 's1',
      butiran: { fasiliti_id: 'f1', status_kelulusan: 'diluluskan' },
    })
  })

  it('is idempotent: no row matched means already decided, no audit', async () => {
    const m = mockClient({ data: [], error: null })
    const decided = await putuskanSusulan(m.client, args)
    expect(decided).toBe(false)
    expect(m.insert).not.toHaveBeenCalled()
  })

  it('throws when the update fails', async () => {
    const m = mockClient({ data: null, error: { message: 'RLS denied' } })
    await expect(putuskanSusulan(m.client, args)).rejects.toThrow('Failed to update approval')
  })
})
