'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { kemaskiniPerbelanjaan } from '@/lib/actions/perbelanjaan'
import { Modal } from '@/components/ui/modal'
import { toast } from '@/components/ui/toast'
import type { Perbelanjaan } from '@/types'

type PerbelanjaanRingkas = Pick<
  Perbelanjaan,
  'id' | 'fasiliti_id' | 'tarikh' | 'perkara' | 'jumlah_keluar' | 'jumlah_bayar' | 'catatan'
>

export function EditPerbelanjaanButton({ perbelanjaan }: { perbelanjaan: PerbelanjaanRingkas }) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)
  const formId = `edit-perbelanjaan-${perbelanjaan.id}`

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await kemaskiniPerbelanjaan(perbelanjaan.id, perbelanjaan.fasiliti_id, formData)
        toast.success('Expense updated', 'Totals have been recalculated.')
        setOpen(false)
        router.refresh()
      } catch (err) {
        toast.error(
          'Failed to update expense',
          err instanceof Error ? err.message : 'Please try again.'
        )
      }
    })
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Edit expense"
        aria-label="Edit expense"
        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-9 sm:h-9 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text-primary)] transition-colors"
      >
        <Pencil size={13} />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        icon={<Pencil size={18} />}
        title="Edit expense"
        description="Correct a mistaken entry. Totals are recalculated automatically."
        maxWidth="max-w-lg"
        ariaLabel="Edit expense"
        footer={
          <>
            <button
              type="submit"
              form={formId}
              disabled={isPending}
              className="flex-1 py-2.5 rounded-[var(--radius-md)] bg-[var(--color-brand)] text-white text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors disabled:opacity-60"
            >
              {isPending ? 'Saving...' : 'Save changes'}
            </button>
            <button
              onClick={() => setOpen(false)}
              disabled={isPending}
              className="flex-1 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-raised)] transition-colors"
            >
              Cancel
            </button>
          </>
        }
      >
        <form id={formId} action={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">Date</span>
              <input
                type="date"
                name="tarikh"
                required
                defaultValue={perbelanjaan.tarikh.slice(0, 10)}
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
                defaultValue={perbelanjaan.perkara}
                className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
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
                defaultValue={perbelanjaan.jumlah_keluar}
                className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                JV already paid (RM){' '}
                <span className="text-[var(--color-text-tertiary)]">(optional)</span>
              </span>
              <input
                type="number"
                name="jumlah_bayar"
                min="0"
                step="0.01"
                inputMode="decimal"
                defaultValue={perbelanjaan.jumlah_bayar}
                className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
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
              defaultValue={perbelanjaan.catatan ?? ''}
              className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
            />
          </label>
        </form>
      </Modal>
    </>
  )
}
