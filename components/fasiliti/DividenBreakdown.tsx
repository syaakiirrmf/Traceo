import type { DividenPenerima } from '@/types'
import { jumlahDividen, jumlahPenerima } from '@/lib/dividen'
import { formatCurrency } from '@/lib/utils'

export function DividenBreakdown({ recipients }: { recipients: DividenPenerima[] }) {
  const totals = jumlahDividen(recipients)
  return (
    <dl className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-8 py-1.5 border-b border-slate-100/80 last:border-0">
      <dt className="text-xs font-medium text-[var(--color-text-tertiary)] uppercase tracking-wide min-w-0 shrink-0 sm:w-52">
        Dividend / Profit Sharing
      </dt>
      <dd className="w-full min-w-0 sm:max-w-lg">
        <ul className="space-y-3">
          {recipients.map((p, index) => (
            <li key={index} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium break-words text-[var(--color-text-primary)]">
                  {p.nama}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  <span className="tabular-nums">{formatCurrency(p.bulanan)}</span> / month
                  <span className="mx-1.5" aria-hidden="true">
                    &middot;
                  </span>
                  {p.bulan} {p.bulan === 1 ? 'month' : 'months'}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-medium tabular-nums text-[var(--color-text-primary)]">
                  <span className="sr-only">Total: </span>
                  {formatCurrency(jumlahPenerima(p))}
                </p>
                {p.jumlah_override != null && (
                  <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">Manual total</p>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex items-baseline justify-between gap-4 text-sm">
          <span className="text-[var(--color-text-secondary)]">Total profit sharing</span>
          <span className="font-semibold tabular-nums text-[var(--color-brand)]">
            {formatCurrency(totals.jumlah_dividen_tempoh)}
          </span>
        </div>
      </dd>
    </dl>
  )
}
