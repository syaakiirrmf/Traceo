'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { dash, formatRM, calculateLTV, STATUS_CONFIG } from '../_helpers'
import { FormulaTooltip, ToggleColumnsButton, StatusBadge } from '../_components'
import { TableSearch, TableSelect, matchesQuery } from '@/components/table/TableSearch'
import { DividenInfo } from '@/components/table/DividenInfo'
import { effectiveArrears } from '@/lib/arrears'
import type { Fasiliti } from '@/types'

function SortIcon({
  colKey,
  sortKey,
  sortDir,
}: {
  colKey: string
  sortKey: string | null
  sortDir: 'asc' | 'desc'
}) {
  if (sortKey !== colKey)
    return <span className="ml-1 text-[var(--color-text-tertiary)] opacity-40">⇅</span>
  return <span className="ml-1 text-[var(--color-brand)]">{sortDir === 'asc' ? '↑' : '↓'}</span>
}

export function JV1Table({ rows }: { rows: Partial<Fasiliti>[] }) {
  const [showExtra, setShowExtra] = useState(false)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  function handleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const STATUS_FILTER_OPTIONS = [
    { value: '', label: 'All Statuses' },
    ...Object.entries(STATUS_CONFIG).map(([value, c]) => ({ value, label: c.label })),
  ]

  const q = query.trim().toLowerCase()
  const visibleRows = useMemo(() => {
    const filtered = rows.filter((f) => {
      if (statusFilter) {
        const effective =
          f.status_fasiliti || ((f.jumlah_tunggakan_semasa ?? 0) > 0 ? 'tertunggak' : 'aktif')
        if (effective !== statusFilter) return false
      }
      if (!q) return true
      return [f.nama_peminjam, f.kod_rujukan, f.pembiaya_modal, f.ringkasan_cagaran].some((v) =>
        matchesQuery(v, q)
      )
    })

    if (!sortKey) return filtered

    return [...filtered].sort((a, b) => {
      let av: number | string = 0
      let bv: number | string = 0
      if (sortKey === 'nama_peminjam') {
        av = (a.nama_peminjam ?? '').toLowerCase()
        bv = (b.nama_peminjam ?? '').toLowerCase()
      } else {
        av = (a[sortKey as keyof typeof a] as number) ?? 0
        bv = (b[sortKey as keyof typeof b] as number) ?? 0
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [rows, q, statusFilter, sortKey, sortDir])

  const totalPembiayaan = visibleRows.reduce((s, f) => s + (f.jumlah_pembiayaan ?? 0), 0)
  const totalTunggakanDiv = visibleRows.reduce((s, f) => s + (f.tunggakan_dividen ?? 0), 0)
  const totalCajLewat = visibleRows.reduce((s, f) => s + (f.caj_lewat ?? 0), 0)
  const totalBayaranTambahan = visibleRows.reduce((s, f) => s + (f.bayaran_tambahan ?? 0), 0)
  const totalTunggakan = visibleRows.reduce((s, f) => s + effectiveArrears(f), 0)

  return (
    <div className="space-y-3">
      {/* Table toolbar / options */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-0.5">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <TableSearch
            value={query}
            onChange={setQuery}
            placeholder="Search name, code, financier..."
            className="w-full sm:w-64"
          />
          <TableSelect
            label="Filter by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
          />
          <p className="text-xs text-[var(--color-text-tertiary)]">
            Note: <strong>(E) Total Arrears</strong> contains the outstanding capital balance &amp;
            committed current claims.
          </p>
        </div>
        <ToggleColumnsButton showExtra={showExtra} onToggle={() => setShowExtra(!showExtra)} />
      </div>

      {/* Main Table Container */}
      <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] shadow-xs overflow-hidden relative">
        <div className="overflow-x-auto max-h-[70vh] scrollbar-thin">
          <table className="w-full text-xs text-left border-collapse">
            {/* Clean Grouped Header (No Pelangi Bullet Dots) */}
            <thead className="sticky top-0 z-30 bg-[var(--color-surface-raised)] border-b border-[var(--color-border)] shadow-xs">
              {/* Level 1: Main Topics */}
              <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)]">
                <th
                  rowSpan={2}
                  className="w-12 px-3 py-3 text-center font-bold text-[var(--color-text-tertiary)] uppercase tracking-wider border-r border-[var(--color-border)] sticky left-0 z-40 bg-[var(--color-surface-raised)]"
                >
                  No.
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-bold text-[var(--color-text-primary)] uppercase tracking-wider border-r border-[var(--color-border)] min-w-[180px] sticky left-12 z-40 bg-[var(--color-surface-raised)]"
                >
                  Capital Financier
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-bold text-[var(--color-text-primary)] uppercase tracking-wider border-r border-[var(--color-border)] min-w-[220px] cursor-pointer select-none hover:bg-slate-100/60 transition-colors"
                  onClick={() => handleSort('nama_peminjam')}
                >
                  <span className="flex items-center">
                    Borrower Name &amp; Code{' '}
                    <SortIcon colKey="nama_peminjam" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th
                  colSpan={2}
                  className="px-4 py-2 font-semibold uppercase tracking-wider text-[var(--color-text-primary)] border-r border-[var(--color-border)] bg-[var(--color-surface-raised)] border-b-2 border-b-[var(--color-text-primary)]"
                >
                  Capital Financing Details
                </th>
                <th
                  colSpan={4}
                  className="px-4 py-2 font-semibold uppercase tracking-wider text-[var(--color-text-primary)] border-r border-[var(--color-border)] bg-[var(--color-surface-raised)] border-b-2 border-b-[var(--color-danger)]"
                >
                  Arrears &amp; Payment Details
                </th>
                <th
                  colSpan={showExtra ? 3 : 1}
                  className="px-4 py-2 font-semibold uppercase tracking-wider text-[var(--color-text-primary)] border-r border-[var(--color-border)] bg-[var(--color-surface-raised)] border-b-2 border-b-[var(--color-text-tertiary)]"
                >
                  Asset Collateral Details
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-[var(--color-text-primary)] uppercase tracking-wider border-r border-[var(--color-border)] min-w-[220px]"
                >
                  Notes
                </th>
                <th
                  rowSpan={2}
                  className="w-16 px-3 py-3 text-center font-semibold text-[var(--color-text-tertiary)] uppercase tracking-wider"
                />
              </tr>

              {/* Level 2: Sub-fields */}
              <tr className="border-b border-[var(--color-border)] text-[11px] text-[var(--color-text-tertiary)] uppercase tracking-wider bg-[var(--color-surface-raised)]">
                {/* Pembiayaan Sub-fields (Financier moved to sticky L1) */}
                <th
                  className="px-3.5 py-2 font-medium text-right border-r border-[var(--color-border)] cursor-pointer select-none hover:bg-slate-100/60 transition-colors"
                  onClick={() => handleSort('jumlah_pembiayaan')}
                >
                  <span className="flex items-center justify-end">
                    Total Financing (RM){' '}
                    <span className="font-semibold text-[var(--color-text-primary)]">(A)</span>
                    <SortIcon colKey="jumlah_pembiayaan" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th className="px-3.5 py-2 font-medium border-r border-[var(--color-border)]">
                  Dividend Sharing (B)
                </th>

                {/* Tunggakan Sub-fields */}
                <th
                  className="px-3.5 py-2 font-medium text-right border-r border-[var(--color-border)] cursor-pointer select-none hover:bg-slate-100/60 transition-colors"
                  onClick={() => handleSort('tunggakan_dividen')}
                >
                  <span className="flex items-center justify-end">
                    Recorded Dividend Arrears (RM)
                    <SortIcon colKey="tunggakan_dividen" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th
                  className="px-3.5 py-2 font-medium text-right border-r border-[var(--color-border)] cursor-pointer select-none hover:bg-slate-100/60 transition-colors"
                  onClick={() => handleSort('caj_lewat')}
                >
                  <span className="flex items-center justify-end">
                    Late Charges (record only)
                    <SortIcon colKey="caj_lewat" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th
                  className="px-3.5 py-2 font-medium text-right border-r border-[var(--color-border)] cursor-pointer select-none hover:bg-slate-100/60 transition-colors"
                  onClick={() => handleSort('bayaran_tambahan')}
                >
                  <span className="flex items-center justify-end">
                    Additional Payments (record only)
                    <SortIcon colKey="bayaran_tambahan" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th
                  className="px-3.5 py-2 font-medium text-right border-r border-[var(--color-border)] bg-[var(--color-surface-raised)] cursor-pointer select-none hover:bg-slate-100/60 transition-colors"
                  onClick={() => handleSort('jumlah_tunggakan_semasa')}
                >
                  <div className="flex items-center justify-end">
                    <span>Outstanding Balance (RM)</span>
                    <span className="font-semibold text-[var(--color-text-primary)] ml-1">(E)</span>
                    <FormulaTooltip content="Outstanding balance = Capital (A) + total Profit Sharing (B) - Paid Payment. Completed facilities are cleared." />
                    <SortIcon
                      colKey="jumlah_tunggakan_semasa"
                      sortKey={sortKey}
                      sortDir={sortDir}
                    />
                  </div>
                </th>

                {/* Cagaran Sub-fields */}
                <th className="px-3.5 py-2 font-medium border-r border-[var(--color-border)]">
                  Type / Location / Value
                </th>
                {showExtra && (
                  <th className="px-3.5 py-2 font-medium border-r border-[var(--color-border)]">
                    Asset Nominee
                  </th>
                )}
                {showExtra && (
                  <th className="px-3.5 py-2 font-medium border-r border-[var(--color-border)]">
                    Transfer of Title / Sale Status
                  </th>
                )}
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="text-center py-16 text-[var(--color-text-tertiary)]">
                    No JV 1 facility records found.
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="text-center py-16 text-[var(--color-text-tertiary)]">
                    No records match your search.
                  </td>
                </tr>
              ) : (
                visibleRows.map((f, index) => {
                  const hasArrears = (f.jumlah_tunggakan_semasa ?? 0) > 0
                  const ltv = calculateLTV(f.jumlah_pembiayaan, f.nilai_cagaran)

                  return (
                    <tr
                      key={f.id}
                      className="hover:bg-[var(--color-surface-raised)]/50 transition-colors group"
                    >
                      {/* Bil — Sticky Left 0 */}
                      <td className="px-3 py-3 text-center font-medium text-[var(--color-text-tertiary)] border-r border-[var(--color-border)] sticky left-0 z-20 bg-[var(--color-surface)] group-hover:bg-[var(--color-surface-raised)]">
                        {index + 1}
                      </td>

                      {/* Capital Financier — Sticky Left 12 (Excel order) */}
                      <td className="px-3.5 py-3 text-[var(--color-text-secondary)] border-r border-[var(--color-border)] sticky left-12 z-20 bg-[var(--color-surface)] group-hover:bg-[var(--color-surface-raised)]">
                        {dash(f.pembiaya_modal)}
                      </td>

                      {/* Nama Peminjam & Kod & Status Badge */}
                      <td className="px-3.5 py-3 border-r border-[var(--color-border)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--color-text-primary)] leading-snug">
                            {dash(f.nama_peminjam)}
                          </span>
                          <StatusBadge
                            status={f.status_fasiliti || (hasArrears ? 'tertunggak' : 'aktif')}
                          />
                        </div>
                        <span className="inline-block mt-1 font-mono text-[11px] text-[var(--color-text-tertiary)]">
                          {f.kod_rujukan}
                        </span>
                      </td>

                      {/* Pembiayaan Modal Group */}
                      <td className="px-3.5 py-3 text-right font-mono font-semibold text-[var(--color-text-primary)] border-r border-[var(--color-border)] tabular-nums">
                        {formatRM(f.jumlah_pembiayaan)}
                      </td>
                      <td className="px-3.5 py-3 text-[var(--color-text-secondary)] border-r border-[var(--color-border)] leading-relaxed min-w-[200px]">
                        <DividenInfo
                          penerima={f.penerima_dividen}
                          bulanan={f.dividen_bulanan}
                          tempoh={f.tempoh_dividen_bulan}
                          jumlah={f.jumlah_dividen_tempoh}
                          kadarDividen={f.kadar_dividen}
                        />
                      </td>

                      {/* Tunggakan & Bayaran Group (Strict color discipline: Red ONLY if > 0) */}
                      <td
                        className={`px-3.5 py-3 text-right font-mono border-r border-[var(--color-border)] tabular-nums ${(f.tunggakan_dividen ?? 0) > 0 ? 'text-[var(--color-danger)] font-medium' : 'text-[var(--color-text-tertiary)]'}`}
                      >
                        {formatRM(f.tunggakan_dividen)}
                      </td>
                      <td
                        className={`px-3.5 py-3 text-right font-mono border-r border-[var(--color-border)] tabular-nums ${(f.caj_lewat ?? 0) > 0 ? 'text-[var(--color-danger)] font-medium' : 'text-[var(--color-text-tertiary)]'}`}
                      >
                        {formatRM(f.caj_lewat)}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono text-[var(--color-text-tertiary)] border-r border-[var(--color-border)] tabular-nums">
                        {formatRM(f.bayaran_tambahan)}
                      </td>

                      {/* E Column: Highlight ONLY IF tungsten > 0 */}
                      <td
                        className={`px-3.5 py-3 text-right font-mono border-r border-[var(--color-border)] tabular-nums ${hasArrears ? 'text-[var(--color-danger)] font-bold bg-[var(--color-danger-subtle)]/30' : 'text-[var(--color-text-tertiary)]'}`}
                      >
                        {formatRM(f.jumlah_tunggakan_semasa)}
                      </td>

                      {/* Cagaran Aset Group */}
                      <td className="px-3.5 py-3 text-[var(--color-text-secondary)] border-r border-[var(--color-border)] leading-relaxed whitespace-pre-line">
                        {dash(f.ringkasan_cagaran)}
                        <div className="flex items-center gap-2 mt-1">
                          {f.nilai_cagaran ? (
                            <span className="text-[10px] text-[var(--color-text-tertiary)]">
                              Value:{' '}
                              <strong className="text-[var(--color-text-secondary)]">
                                {formatRM(f.nilai_cagaran)}
                              </strong>
                            </span>
                          ) : null}
                          {ltv && (
                            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-[var(--color-surface-raised)] text-[var(--color-text-secondary)] border border-[var(--color-border)]">
                              LTV: {ltv}
                            </span>
                          )}
                        </div>
                      </td>
                      {showExtra && (
                        <td className="px-3.5 py-3 text-[var(--color-text-secondary)] border-r border-[var(--color-border)]">
                          {dash(f.penama_aset)}
                        </td>
                      )}
                      {showExtra && (
                        <td className="px-3.5 py-3 text-[var(--color-text-secondary)] border-r border-[var(--color-border)]">
                          {dash(f.status_pindahmilik)}
                        </td>
                      )}

                      {/* Catatan */}
                      <td className="px-3.5 py-3 text-[var(--color-text-secondary)] border-r border-[var(--color-border)] whitespace-pre-line leading-relaxed">
                        {dash(f.catatan_am)}
                      </td>

                      {/* Link Action */}
                      <td className="px-3 py-3 text-center">
                        <Link
                          href={`/dashboard/fasiliti/${f.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:underline"
                        >
                          View
                          <ArrowUpRight size={12} />
                        </Link>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>

            {/* Sticky Footer Summary */}
            {visibleRows.length > 0 && (
              <tfoot className="sticky bottom-0 z-30 bg-[var(--color-surface-raised)] font-semibold text-xs border-t-2 border-[var(--color-border-strong)] shadow-xs">
                <tr>
                  <td
                    colSpan={2}
                    className="px-4 py-3 text-right uppercase tracking-wider text-[var(--color-text-primary)] border-r border-[var(--color-border)] sticky left-0 z-40 bg-[var(--color-surface-raised)]"
                  >
                    Total ({visibleRows.length} Records)
                  </td>
                  <td className="border-r border-[var(--color-border)]" />
                  <td className="px-3.5 py-3 text-right font-mono text-[var(--color-text-primary)] border-r border-[var(--color-border)]">
                    {formatRM(totalPembiayaan)}
                  </td>
                  <td className="border-r border-[var(--color-border)]" />
                  <td
                    className={`px-3.5 py-3 text-right font-mono border-r border-[var(--color-border)] ${totalTunggakanDiv > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-tertiary)]'}`}
                  >
                    {formatRM(totalTunggakanDiv)}
                  </td>
                  <td
                    className={`px-3.5 py-3 text-right font-mono border-r border-[var(--color-border)] ${totalCajLewat > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-tertiary)]'}`}
                  >
                    {formatRM(totalCajLewat)}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono text-[var(--color-text-tertiary)] border-r border-[var(--color-border)]">
                    {formatRM(totalBayaranTambahan)}
                  </td>
                  <td
                    className={`px-3.5 py-3 text-right font-mono font-bold border-r border-[var(--color-border)] ${totalTunggakan > 0 ? 'text-[var(--color-danger)] bg-[var(--color-danger-subtle)]/40' : 'text-[var(--color-text-primary)]'}`}
                  >
                    {formatRM(totalTunggakan)}
                  </td>
                  <td colSpan={showExtra ? 5 : 3} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  )
}
