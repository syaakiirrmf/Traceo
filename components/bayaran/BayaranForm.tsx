'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { tambahBayaran } from '@/lib/actions/bayaran'
import { toast } from '@/components/ui/toast'
import type { Bayaran, BayaranJenis } from '@/types'

export const JENIS_OPTIONS: { value: BayaranJenis; label: string }[] = [
  { value: 'dividen', label: 'Dividend / Profit sharing' },
  { value: 'modal', label: 'Capital' },
  { value: 'caj_lewat', label: 'Late charge' },
  { value: 'lain', label: 'Others' },
  { value: 'na', label: 'N/A' },
]

export const KAEDAH_OPTIONS: { value: NonNullable<Bayaran['kaedah_bayaran']>; label: string }[] = [
  { value: 'internet_banking', label: 'Internet Banking' },
  { value: 'tunai', label: 'Cash' },
  { value: 'cek', label: 'Cheque' },
  { value: 'lain', label: 'Others' },
]

export function BayaranForm({ fasilitiId }: { fasilitiId: string }) {
  const [open, setOpen] = useState(false)
  const [kaedah, setKaedah] = useState<NonNullable<Bayaran['kaedah_bayaran']>>(
    'internet_banking'
  )
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await tambahBayaran(fasilitiId, formData)
        toast.success('Payment recorded', 'New payment record has been saved.')
        setOpen(false)
        setKaedah('internet_banking')
        router.refresh()
      } catch (err) {
        toast.error('Failed to record payment', err instanceof Error ? err.message : 'Please try again.')
      }
    })
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-brand)] text-white text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors shadow-[var(--shadow-sm)]"
      >
        <Plus size={14} />
        Record payment
      </button>
    )
  }

  return (
    <form
      action={handleSubmit}
      className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)]/50 p-4 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Payment date
          </span>
          <input
            type="date"
            name="tarikh_bayar"
            required
            defaultValue={today}
            max={today}
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Amount (RM)
          </span>
          <input
            type="number"
            name="jumlah"
            required
            min="0.01"
            step="0.01"
            inputMode="decimal"
            placeholder="e.g. 5000"
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Payment type
          </span>
          <select
            name="jenis"
            defaultValue="dividen"
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          >
            {JENIS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Payment method
          </span>
          <select
            name="kaedah_bayaran"
            value={kaedah}
            onChange={(e) => setKaedah(e.target.value as NonNullable<Bayaran['kaedah_bayaran']>)}
            required
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          >
            {KAEDAH_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {kaedah === 'lain' && (
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Specify method
          </span>
          <input
            type="text"
            name="kaedah_bayaran_lain"
            required
            maxLength={200}
            placeholder="e.g. E-wallet / online transfer via ..."
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          />
        </label>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-[var(--color-text-secondary)]">
          Remark <span className="text-[var(--color-text-tertiary)]">(optional)</span>
        </span>
        <input
          type="text"
          name="catatan"
          maxLength={1000}
          placeholder="e.g. Month 3 instalment payment — receipt #123"
          className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
        />
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--color-brand)] text-white text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors disabled:opacity-60"
        >
          {isPending ? 'Saving...' : 'Save payment'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={isPending}
          className="min-h-[44px] px-4 rounded-[var(--radius-md)] border border-[var(--color-border)] text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-raised)] transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
