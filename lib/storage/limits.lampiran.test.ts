import { describe, expect, it } from 'vitest'
import { isTrustedLampiranUrl, safeLampiranHref } from './limits'

describe('isTrustedLampiranUrl', () => {
  it('menerima URL Cloudinary https', () => {
    expect(isTrustedLampiranUrl('https://res.cloudinary.com/demo/image/upload/a.jpg')).toBe(true)
  })

  it.each([
    'http://res.cloudinary.com/demo/a.jpg',
    'https://res.cloudinary.com.evil.com/a.jpg',
    'https://evil.com/?u=https://res.cloudinary.com/',
    'http://169.254.169.254/latest/meta-data/',
    'javascript:alert(1)',
    'not a url',
    '',
    null,
    undefined,
  ])('menolak %s', (url) => {
    expect(isTrustedLampiranUrl(url)).toBe(false)
  })

  it('safeLampiranHref pulangkan undefined untuk URL luar', () => {
    expect(safeLampiranHref('https://evil.com/x')).toBeUndefined()
  })
})
