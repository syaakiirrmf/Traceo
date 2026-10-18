'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, AlertTriangle } from 'lucide-react'
import { padamPerbelanjaan } from '@/lib/actions/perbelanjaan'
import { Modal } from '@/components/ui/modal'
import { toast } from '@/components/ui/toast'

interface DeletePerbelanjaanButtonProps {
  perbelanjaanId: string
  fasilitiId: string
  label: string
}

export function DeletePerbelanjaanButton({
  perbelanjaanId,
  fasilitiId,
  label,
}: DeletePerbelanjaanButtonProps) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleDelete() {
    startTransition(async () => {
      try {
        await padamPerbelanjaan(perbelanjaanId, fasilitiId)
        toast.success('Expense deleted', 'Expense record has been removed.')
        setOpen(false)
        router.refresh()
      } catch (err) {
        setOpen(false)
        toast.error('Failed to delete expense', err instanceof Error ? err.message : 'Please try again.')
      }
    })
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Delete expense"
        aria-label="Delete expense"
        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-9 sm:h-9 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-danger-subtle)] hover:text-[var(--color-danger)] transition-colors"
      >
        <Trash2 size={13} />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        icon={<AlertTriangle size={18} />}
        iconTone="danger"
        title="Delete expense?"
        description="The expense record will be removed and totals recalculated. This action cannot be undone."
        maxWidth="max-w-sm"
        ariaLabel="Delete expense"
        footer={
          <>
            <button
              onClick={handleDelete}
              disabled={isPending}
              className="flex-1 py-2.5 rounded-[var(--radius-md)] bg-[var(--color-danger)] text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {isPending ? 'Deleting...' : 'Yes, delete'}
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
        <div className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
          Expense <span className="font-medium text-[var(--color-text-primary)]">{label}</span>{' '}
          will be permanently deleted.
        </div>
      </Modal>
    </>
  )
}
