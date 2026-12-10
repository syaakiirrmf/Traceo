import { createHash } from 'crypto'

// Supabase leaked password protection perlukan pelan Pro, jadi semua laluan
// yang menetapkan kata laluan mesti melalui assertPasswordAcceptable().

export const PASSWORD_MIN_LENGTH = 8

export const PASSWORD_COMPROMISED_MESSAGE =
  'This password has been exposed in a public data breach. Please choose another password.'

export function validatePasswordStrength(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain uppercase letters, lowercase letters and numbers.'
  }
  return null
}

// HaveIBeenPwned k-anonymity: hanya 5 aksara pertama hash SHA-1 dihantar.
// Fail-open: jika API gagal atau tamat masa, kata laluan tidak disekat.
export async function isPasswordCompromised(password: string): Promise<boolean> {
  const sha1 = createHash('sha1').update(password).digest('hex').toUpperCase()
  const prefix = sha1.slice(0, 5)
  const suffix = sha1.slice(5)
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return false
    const body = await res.text()
    return body.split('\n').some((line) => line.trim().startsWith(suffix + ':'))
  } catch {
    return false
  }
}

export async function assertPasswordAcceptable(password: string): Promise<void> {
  const strengthError = validatePasswordStrength(password)
  if (strengthError) throw new Error(strengthError)
  if (await isPasswordCompromised(password)) {
    throw new Error(PASSWORD_COMPROMISED_MESSAGE)
  }
}
