'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { kemaskiniBayaran } from '@/lib/actions/bayaran'
import { Modal } from '@/components/ui/modal'
import { toast } from '@/components/ui/toast'
import { JENIS_OPTIONS, KAEDAH_OPTIONS } from '@/components/bayaran/BayaranForm'
import type { Bayaran } from '@/types'

type BayaranRingkas = Pick<
  Bayaran,
  | 'id'
  | 'fasiliti_id'
  | 'tarikh_bayar'
  | 'jumlah'
  | 'jenis'
  | 'kaedah_bayaran'
  | 'kaedah_bayaran_lain'
  | 'catatan'
>

export function EditBayaranButton({ bayaran }: { bayaran: BayaranRingkas }) {
  const [open, setOpen] = useState(false)
  const [kaedah, setKaedah] = useState<string>(bayaran.kaedah_bayaran ?? '')
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)
  const formId = `edit-bayaran-${bayaran.id}`

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await kemaskiniBayaran(bayaran.id, bayaran.fasiliti_id, formData)
        toast.success('Payment updated', 'Balance has been recalculated.')
        setOpen(false)
        router.refresh()
      } catch (err) {
        toast.error(
          'Failed to update payment',
          err instanceof Error ? err.message : 'Please try again.'
        )
      }
    })
  }

  return (
    <>
      <button
        onClick={() => {
          setKaedah(bayaran.kaedah_bayaran ?? '')
          setOpen(true)
        }}
        title="Edit payment"
        aria-label="Edit payment"
        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-9 sm:h-9 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text-primary)] transition-colors"
      >
        <Pencil size={13} />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        icon={<Pencil size={18} />}
        title="Edit payment"
        description="Correct a mistaken entry. The facility balance is recalculated automatically."
        maxWidth="max-w-lg"
        ariaLabel="Edit payment"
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
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Payment date
              </span>
              <input
                type="date"
                name="tarikh_bayar"
                required
                defaultValue={bayaran.tarikh_bayar.slice(0, 10)}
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
                defaultValue={bayaran.jumlah}
                className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm tabular-nums text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Payment type
              </span>
              <select
                name="jenis"
                defaultValue={bayaran.jenis}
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
                onChange={(e) => setKaedah(e.target.value)}
                className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
              >
                <option value="">Not specified</option>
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
                defaultValue={bayaran.kaedah_bayaran_lain ?? ''}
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
              defaultValue={bayaran.catatan ?? ''}
              className="h-11 sm:h-10 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] transition-colors"
            />
          </label>
        </form>
      </Modal>
    </>
  )
}
