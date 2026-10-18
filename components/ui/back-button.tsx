'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

/**
 * Butang back yang ingat tempat asal.
 *
 * - Kalau pengguna sampai sini dari table (cth. table JV yang ditapis),
 *   `router.back()` bawa balik tepat ke table itu — filter + scroll kekal.
 * - Kalau dibuka terus (bookmark/tab baharu, tiada history),
 *   fallback ke `fallbackHref` (cth. table ikut kategori rekod ini).
 *
 * PENTING: semua pautan "balik ke parent" (Cancel / anak panah di sub-page)
 * mesti guna komponen ini, BUKAN `<a href>` biasa. Pautan biasa menolak
 * (push) entri pendua ke dalam history — kemudian `router.back()` di page
 * parent akan pop semula ke sub-page itu, menghasilkan gelung back yang
 * tidak berkesudahan (detail ↔ edit ↔ detail …).
 */
export function BackButton({
  fallbackHref,
  ariaLabel = 'Back',
  className,
  children,
}: {
  fallbackHref: string
  ariaLabel?: string
  className?: string
  children?: React.ReactNode
}) {
  const router = useRouter()

  function goBack() {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back()
    } else {
      router.push(fallbackHref)
    }
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={ariaLabel}
      className={
        className ??
        'mt-0.5 w-9 h-9 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text-primary)] transition-colors flex-shrink-0 cursor-pointer'
      }
    >
      {children ?? <ArrowLeft size={15} />}
    </button>
  )
}
