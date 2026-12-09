import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import type { Mock } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

import { GET } from '@/app/api/cron/keep-alive/route'
import { createAdminClient } from '@/lib/supabase/admin'

function req(auth?: string) {
  return new NextRequest('http://localhost/api/cron/keep-alive', {
    headers: auth ? { authorization: auth } : {},
  })
}

function mockSelect(impl: () => Promise<unknown>) {
  const select = vi.fn(impl)
  ;(createAdminClient as Mock).mockReturnValue({ from: vi.fn().mockReturnValue({ select }) })
  return select
}

describe('GET /api/cron/keep-alive', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('CRON_SECRET', 'test-secret')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns 401 without the cron secret', async () => {
    const res = await GET(req())
    expect(res.status).toBe(401)
    expect(createAdminClient).not.toHaveBeenCalled()
  })

  it('returns 401 with a wrong secret', async () => {
    const res = await GET(req('Bearer wrong'))
    expect(res.status).toBe(401)
  })

  it('returns 401 when CRON_SECRET is not configured', async () => {
    vi.stubEnv('CRON_SECRET', '')
    const res = await GET(req('Bearer '))
    expect(res.status).toBe(401)
  })

  it('queries the database and returns 200', async () => {
    const select = mockSelect(async () => ({ error: null }))
    const res = await GET(req('Bearer test-secret'))
    expect(res.status).toBe(200)
    expect(select).toHaveBeenCalledWith('id', { count: 'exact', head: true })
  })

  it('returns 503 when the database errors', async () => {
    mockSelect(async () => ({ error: { message: 'paused' } }))
    const res = await GET(req('Bearer test-secret'))
    expect(res.status).toBe(503)
  })

  it('returns 503 when the query throws', async () => {
    mockSelect(async () => {
      throw new Error('boom')
    })
    const res = await GET(req('Bearer test-secret'))
    expect(res.status).toBe(503)
  })
})
