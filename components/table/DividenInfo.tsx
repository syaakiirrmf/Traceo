import type { DividenPenerima } from '@/types'
import { formatCurrency } from '@/lib/utils'
import { KadarDividen } from './KadarDividen'

interface DividenInfoProps {
  penerima?: DividenPenerima[]
  bulanan?: number | null
  tempoh?: number | null
  jumlah?: number | null
  kadarDividen?: string | null
}

export function DividenInfo({ bulanan, tempoh, jumlah, kadarDividen, penerima }: DividenInfoProps) {
  const monthly = Number(bulanan) || 0
  const months = Number(tempoh) || 0
  const total = Number(jumlah) || 0

  if (monthly <= 0 && total <= 0) {
    return <KadarDividen value={kadarDividen} />
  }

  return (
    <span className="block space-y-0.5 min-w-0">
      {monthly > 0 && (
        <span className="block font-mono font-semibold tabular-nums text-[var(--color-text-primary)]">
          {formatCurrency(monthly)}
          <span className="ml-1 font-sans text-[10px] font-normal text-[var(--color-text-tertiary)]">
            /month
          </span>
        </span>
      )}
      {!!penerima?.length && (
        <span className="block text-xs text-[var(--color-text-secondary)]">
          {penerima.length} recipients{!months ? ' · Different periods' : ''}
        </span>
      )}
      {months > 0 && (
        <span className="block text-[10px] text-[var(--color-text-tertiary)]">
          × {months} months
        </span>
      )}
      {total > 0 && (
        <span className="block text-[11px] text-[var(--color-text-secondary)]">
          Total: <span className="font-semibold tabular-nums">{formatCurrency(total)}</span>
        </span>
      )}
      {kadarDividen && (
        <span className="block pt-0.5 text-[10px] text-[var(--color-text-tertiary)]">
          <KadarDividen value={kadarDividen} compact />
        </span>
      )}
    </span>
  )
}
