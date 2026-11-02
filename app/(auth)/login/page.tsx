'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck, Stamp } from 'lucide-react'
import styles from '../auth.module.css'

function IdleNotice() {
  const params = useSearchParams()
  const reason = params.get('reason')
  if (reason !== 'idle' && reason !== 'tab') return null
  return (
    <div role="alert" className={styles.notice}>
      <CircleAlert size={18} strokeWidth={1.7} aria-hidden />
      <span>{reason === 'tab'
        ? 'You were logged out because the browser tab was closed. Please sign in again.'
        : 'You were logged out after 2 hours of inactivity. Please sign in again.'}</span>
    </div>
  )
}

export default function LoginPage() {
  const router = useRouter()
  const [emel, setEmel] = useState('')
  const [kataLaluan, setKataLaluan] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emel, password: kataLaluan }),
      })

      if (!res.ok) {
        const data = await res
          .json()
          .catch(() => ({ error: 'Invalid email or password. Please try again.' }))
        setError(data.error ?? 'Invalid email or password. Please try again.')
        setLoading(false)
        return
      }
    } catch {
      setError('Network error. Please try again.')
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }


  return (
    <section className={styles.folio} aria-labelledby="sign-in-heading">
      <div className={styles.folioHeader}>
        <span><LockKeyhole size={14} strokeWidth={1.7} aria-hidden /> Account access</span>
        <span>TRACEO / JV</span>
      </div>
      <div className={styles.folioBody}>
        <div className={styles.formHeading}>
          <h1 id="sign-in-heading">Sign in</h1>
          <p>Enter your credentials to continue.</p>
        </div>
        <Suspense fallback={null}><IdleNotice /></Suspense>
        <form onSubmit={handleSubmit} className={styles.form} aria-busy={loading}>
          <div className={styles.field}>
            <label htmlFor="emel">Email address</label>
            <input
              id="emel" name="email" type="email" autoComplete="email"
              autoCapitalize="none" spellCheck={false} required
              value={emel} onChange={(e) => setEmel(e.target.value)}
              placeholder="name@company.com" className={styles.input} disabled={loading}
              aria-describedby={error ? 'login-error' : undefined}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="kata-laluan">Password</label>
            <div className={styles.passwordField}>
              <input
                id="kata-laluan" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete="current-password" required
                value={kataLaluan} onChange={(e) => setKataLaluan(e.target.value)}
                placeholder="Enter your password" className={styles.input} disabled={loading}
                aria-describedby={error ? 'login-error' : undefined}
              />
              <button
                type="button" className={styles.passwordToggle} disabled={loading}
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword} aria-controls="kata-laluan"
              >
                {showPassword ? <EyeOff size={18} strokeWidth={1.6} aria-hidden /> : <Eye size={18} strokeWidth={1.6} aria-hidden />}
              </button>
            </div>
          </div>
          {error && (
            <div id="login-error" role="alert" className={styles.error}>
              <CircleAlert size={18} strokeWidth={1.7} aria-hidden /><span>{error}</span>
            </div>
          )}
          <button type="submit" disabled={loading} className={styles.submit}>
            {loading ? <LoaderCircle size={18} className={styles.spinner} aria-hidden /> : <Stamp size={18} strokeWidth={1.7} aria-hidden />}
            <span>{loading ? 'Signing in…' : 'Sign in to Traceo'}</span>
            {!loading && <ArrowRight size={17} strokeWidth={1.7} aria-hidden />}
          </button>
        </form>
        <div className={styles.accessNote}>
          <ShieldCheck size={17} strokeWidth={1.5} aria-hidden />
          <p>Don&apos;t have an account?<br /><span>Contact an Administrator for access.</span></p>
        </div>
      </div>
      <div className={styles.folioFooter}>
        <span>JV Facility Management</span><span>Authorised access only</span>
      </div>
    </section>
  )
}
