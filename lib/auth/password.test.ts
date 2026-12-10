import { createHash } from 'crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  assertPasswordAcceptable,
  isPasswordCompromised,
  PASSWORD_COMPROMISED_MESSAGE,
  validatePasswordStrength,
} from './password'

function hibpBody(password: string): string {
  const suffix = createHash('sha1').update(password).digest('hex').toUpperCase().slice(5)
  return `0000000000000000000000000000000000A:1\r\n${suffix}:42\r\n`
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('validatePasswordStrength', () => {
  it('menolak kata laluan pendek', () => {
    expect(validatePasswordStrength('Ab1')).toMatch(/at least 8/)
  })

  it('menolak tanpa huruf besar, huruf kecil atau nombor', () => {
    expect(validatePasswordStrength('abcdefg1')).toMatch(/uppercase/)
    expect(validatePasswordStrength('ABCDEFG1')).toMatch(/uppercase/)
    expect(validatePasswordStrength('Abcdefgh')).toMatch(/uppercase/)
  })

  it('menerima kata laluan kuat', () => {
    expect(validatePasswordStrength('Abcdefg1')).toBeNull()
  })
})

describe('isPasswordCompromised', () => {
  it('hanya menghantar 5 aksara pertama hash', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(''))
    vi.stubGlobal('fetch', fetchMock)
    await isPasswordCompromised('Abcdefg1')
    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toMatch(/\/range\/[0-9A-F]{5}$/)
  })

  it('pulang true bila suffix ada dalam senarai HIBP', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(hibpBody('Password123'))))
    await expect(isPasswordCompromised('Password123')).resolves.toBe(true)
  })

  it('pulang false bila suffix tiada', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(hibpBody('Lain1234'))))
    await expect(isPasswordCompromised('Password123')).resolves.toBe(false)
  })

  it('fail-open bila API gagal', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')))
    await expect(isPasswordCompromised('Password123')).resolves.toBe(false)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })))
    await expect(isPasswordCompromised('Password123')).resolves.toBe(false)
  })
})

describe('assertPasswordAcceptable', () => {
  it('menolak kata laluan lemah tanpa memanggil HIBP', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(assertPasswordAcceptable('lemah')).rejects.toThrow(/at least 8/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('menolak kata laluan yang bocor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(hibpBody('Password123'))))
    await expect(assertPasswordAcceptable('Password123')).rejects.toThrow(
      PASSWORD_COMPROMISED_MESSAGE
    )
  })

  it('menerima kata laluan kuat yang tidak bocor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('')))
    await expect(assertPasswordAcceptable('Zq8!vWm2rT')).resolves.toBeUndefined()
  })
})
