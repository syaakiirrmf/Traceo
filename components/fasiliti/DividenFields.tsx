'use client'

import { useState } from 'react'
import type { DividenPenerima } from '@/types'
import { jumlahDividen, jumlahPenerima } from '@/lib/dividen'
import { formatCurrency } from '@/lib/utils'
import { RotateCcw } from 'lucide-react'

type TempohPilihan = '6' | '12' | 'others'

interface DividenFieldsProps {
  defaultPenerima?: DividenPenerima[]
  onAdd?: (row: DividenPenerima) => void
  isJV1: boolean
  defaultBulanan?: number | null
  defaultTempoh?: number | null
  defaultJumlah?: number | null
  inputCls?: string
  labelCls?: string
  hintCls?: string
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function normaliseMonths(value: string): number {
  const n = Math.round(Number(value))
  return Number.isFinite(n) && n > 0 ? n : 0
}

function LegacyDividenFields({
  onAdd,
  isJV1,
  defaultBulanan,
  defaultTempoh,
  defaultJumlah,
  inputCls = 'w-full h-10 px-3.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15 transition-colors font-mono tabular-nums',
  labelCls = 'block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]',
  hintCls = 'text-[11px] text-[var(--color-text-tertiary)]',
}: DividenFieldsProps) {
  const initialMonths = defaultTempoh && defaultTempoh > 0 ? defaultTempoh : 12
  const initialBulanan = defaultBulanan ?? 0
  const initialComputed = round2(initialBulanan * initialMonths)
  const initialJumlah = defaultJumlah ?? initialComputed

  const [bulanan, setBulanan] = useState(
    defaultBulanan && defaultBulanan > 0 ? String(defaultBulanan) : ''
  )
  const [pilihan, setPilihan] = useState<TempohPilihan>(
    defaultTempoh === 6
      ? '6'
      : defaultTempoh === 12
        ? '12'
        : defaultTempoh && defaultTempoh > 0
          ? 'others'
          : '12'
  )
  const [customBulan, setCustomBulan] = useState(
    defaultTempoh && defaultTempoh !== 6 && defaultTempoh !== 12 ? String(defaultTempoh) : ''
  )
  const [jumlah, setJumlah] = useState(
    defaultJumlah != null || initialJumlah > 0 ? String(initialJumlah) : ''
  )
  const [manual, setManual] = useState(
    defaultJumlah != null && Math.abs(initialJumlah - initialComputed) > 0.005
  )

  const months = pilihan === '6' ? 6 : pilihan === '12' ? 12 : normaliseMonths(customBulan)

  function autoValue(nextBulanan: string, nextMonths: number): string {
    const monthly = Number(nextBulanan)
    if (!Number.isFinite(monthly) || monthly <= 0 || nextMonths <= 0) return ''
    return String(round2(monthly * nextMonths))
  }

  function handleBulanan(value: string) {
    setBulanan(value)
    if (!manual) setJumlah(autoValue(value, months))
  }

  function handlePilihan(value: TempohPilihan) {
    setPilihan(value)
    const nextMonths = value === '6' ? 6 : value === '12' ? 12 : normaliseMonths(customBulan)
    if (!manual) setJumlah(autoValue(bulanan, nextMonths))
  }

  function handleCustomBulan(value: string) {
    setCustomBulan(value)
    if (!manual) setJumlah(autoValue(bulanan, normaliseMonths(value)))
  }

  function handleJumlah(value: string) {
    setJumlah(value)
    setManual(true)
  }

  function resetAuto() {
    setManual(false)
    setJumlah(autoValue(bulanan, months))
  }

  const monthlyLabel = isJV1 ? 'Dividend per Month (RM)' : 'Profit Sharing per Month (RM)'
  const totalLabel = months > 0 ? `Total for ${months} Months (RM)` : 'Total for Period (RM)'

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className={labelCls}>{monthlyLabel}</label>
          <input
            type="number"
            name="dividen_bulanan"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={bulanan}
            onChange={(e) => handleBulanan(e.target.value)}
            placeholder="0.00"
            className={inputCls}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelCls}>Period</label>
          <select
            value={pilihan}
            onChange={(e) => handlePilihan(e.target.value as TempohPilihan)}
            className={inputCls.replace('font-mono tabular-nums', '')}
          >
            <option value="6">6 months</option>
            <option value="12">12 months</option>
            <option value="others">Others…</option>
          </select>
          {pilihan === 'others' && (
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="120"
              step="1"
              value={customBulan}
              onChange={(e) => handleCustomBulan(e.target.value)}
              placeholder="Months (e.g. 9)"
              className={inputCls}
            />
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 min-h-[18px]">
            <label className={labelCls}>{totalLabel}</label>
            {manual && (
              <button
                type="button"
                onClick={resetAuto}
                className="inline-flex items-center gap-1 shrink-0 text-[11px] font-medium text-[var(--color-brand)] hover:underline"
              >
                <RotateCcw size={11} />
                Auto
              </button>
            )}
          </div>
          <input
            type="number"
            name="jumlah_dividen_tempoh"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={jumlah}
            onChange={(e) => handleJumlah(e.target.value)}
            placeholder="Auto-calculated"
            className={inputCls}
          />
        </div>
      </div>

      <p className={hintCls}>
        {manual
          ? 'Manual override — total is not recalculated when the monthly amount or period changes. Click Auto to resync.'
          : months > 0
            ? `Auto-calculated: monthly amount × ${months} months. You can edit the total to override.`
            : 'Enter a monthly amount and period to auto-calculate the total. You can also type the total directly.'}
      </p>

      <button
        type="button"
        className="min-h-11 text-sm font-semibold text-[var(--color-brand)] hover:underline focus-visible:outline-2"
        onClick={() =>
          onAdd?.({
            nama: '',
            bulanan: Number(bulanan) || 0,
            bulan: months || 12,
            jumlah_override: manual ? Number(jumlah) : null,
          })
        }
      >
        Add recipients
      </button>
      <input type="hidden" name="tempoh_dividen_bulan" value={months > 0 ? String(months) : ''} />
    </div>
  )
}

export function DividenFields(props: DividenFieldsProps) {
  const [rows, setRows] = useState<DividenPenerima[]>(props.defaultPenerima ?? [])
  const [enabled, setEnabled] = useState(rows.length > 0 || props.defaultBulanan === undefined)
  const inputCls =
    props.inputCls ??
    'w-full h-11 px-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/30'
  const labelCls =
    props.labelCls ?? 'block text-xs font-semibold text-[var(--color-text-secondary)]'
  const buttonCls =
    'min-h-11 px-2 text-sm font-semibold text-[var(--color-brand)] hover:underline focus-visible:outline-2 disabled:opacity-50'
  const totals = jumlahDividen(rows)
  function update(index: number, patch: Partial<DividenPenerima>) {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }
  if (!enabled)
    return (
      <LegacyDividenFields
        {...props}
        onAdd={(row) => {
          setRows([row])
          setEnabled(true)
        }}
      />
    )
  return (
    <section
      className="space-y-4 sm:col-span-2"
      aria-label={props.isJV1 ? 'Dividend recipients' : 'Profit sharing recipients'}
    >
      <p className="text-sm text-[var(--color-text-secondary)]">
        Enter a monthly amount and period for each recipient. Totals are calculated separately for each
        recipient.
      </p>
      {rows.map((row, index) => (
        <fieldset
          key={index}
          className="border-b border-[var(--color-border)] pb-4 space-y-3 min-w-0"
        >
          <legend className="text-sm font-semibold mb-2">Recipient {index + 1}</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <label className={labelCls}>
              Name
              <input
                className={inputCls + ' mt-1'}
                required
                maxLength={200}
                value={row.nama}
                onChange={(e) => update(index, { nama: e.target.value })}
              />
            </label>
            <label className={labelCls}>
              Per month (RM)
              <input
                className={inputCls + ' mt-1'}
                type="number"
                inputMode="decimal"
                required
                min="0"
                max="999999999999"
                step="0.01"
                value={row.bulanan}
                onChange={(e) => update(index, { bulanan: Number(e.target.value) })}
              />
            </label>
            <label className={labelCls}>
              Period (months)
              <input
                className={inputCls + ' mt-1'}
                type="number"
                inputMode="numeric"
                required
                min="1"
                max="120"
                step="1"
                value={row.bulan || ''}
                onChange={(e) => update(index, { bulan: Number(e.target.value) })}
              />
            </label>
            <div>
              <label className={labelCls}>
                Total (RM)
                <input
                  className={inputCls + ' mt-1'}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="999999999999"
                  step="0.01"
                  value={jumlahPenerima(row)}
                  onChange={(e) =>
                    update(index, {
                      jumlah_override: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
              {row.jumlah_override !== null && (
                <button
                  className={buttonCls}
                  type="button"
                  onClick={() => update(index, { jumlah_override: null })}
                >
                  Reset to auto total
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            className={buttonCls}
            aria-label={`Remove recipient ${index + 1}${row.nama ? ': ' + row.nama : ''}`}
            onClick={() => setRows(rows.filter((_, i) => i !== index))}
          >
            Remove recipient
          </button>
        </fieldset>
      ))}
      {!rows.length && (
        <p className="text-sm">No recipients. Add a recipient to record profit sharing.</p>
      )}
      <button
        type="button"
        disabled={rows.length >= 100}
        className={buttonCls}
        onClick={() =>
          setRows([...rows, { nama: '', bulanan: 0, bulan: 12, jumlah_override: null }])
        }
      >
        + Add recipient
      </button>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-live="polite">
        <span>
          Combined monthly amount: <strong>{formatCurrency(totals.dividen_bulanan)}</strong>
        </span>
        <span>
          Total for all recipients: <strong>{formatCurrency(totals.jumlah_dividen_tempoh)}</strong>
        </span>
      </div>
      <p className="text-xs text-[var(--color-text-secondary)]">
        Each total is monthly amount × months. Edit a total only when an agreed amount differs.
        Different periods are calculated separately.
      </p>
      <input type="hidden" name="penerima_dividen" value={JSON.stringify(rows)} />
      <input type="hidden" name="dividen_bulanan" value={totals.dividen_bulanan} />
      <input type="hidden" name="tempoh_dividen_bulan" value={totals.tempoh_dividen_bulan ?? ''} />
      <input type="hidden" name="jumlah_dividen_tempoh" value={totals.jumlah_dividen_tempoh} />
    </section>
  )
}
