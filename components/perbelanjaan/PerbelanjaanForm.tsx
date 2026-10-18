'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { tambahPerbelanjaan } from '@/lib/actions/perbelanjaan'
import { toast } from '@/components/ui/toast'

export function PerbelanjaanForm({ fasilitiId }: { fasilitiId: string }) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await tambahPerbelanjaan(fasilitiId, formData)
        toast.success('Expense recorded', 'Project expense record has been saved.')
        setOpen(false)
        router.refresh()
      } catch (err) {
        toast.error('Failed to record expense', err instanceof Error ? err.message : 'Please try again.')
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
        Record expense
      </button>
    )
  }

  return (
    <form
      action={handleSubmit}
      className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)]/50 p-4 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">Date</span>
          <input
            type="date"
            name="tarikh"
            required
            defaultValue={today}
            max={today}
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Description <span className="text-[var(--color-text-tertiary)]">(max 500)</span>
          </span>
          <input
            type="text"
            name="perkara"
            required
            maxLength={500}
            placeholder="e.g. Roof repair — contractor Ali"
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Expense amount (RM)
          </span>
          <input
            type="number"
            name="jumlah_keluar"
            required
            min="0.01"
            step="0.01"
            inputMode="decimal"
            placeholder="e.g. 10000"
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            JV already paid (RM) <span className="text-[var(--color-text-tertiary)]">(optional)</span>
          </span>
          <input
            type="number"
            name="jumlah_bayar"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="e.g. 3000"
            className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-[var(--color-text-secondary)]">
          Remark <span className="text-[var(--color-text-tertiary)]">(optional)</span>
        </span>
        <input
          type="text"
          name="catatan"
          maxLength={1000}
          placeholder="e.g. Receipt #45 — claim from JV month 6"
          className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
        />
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="min-h-[44px] px-4 rounded-[var(--radius-md)] bg-[var(--color-brand)] text-white text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors disabled:opacity-60"
        >
          {isPending ? 'Saving...' : 'Save expense'}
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
