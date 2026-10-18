'use client'

import Link from 'next/link'
import { Landmark, MapPin, Ruler, ArrowUpRight, Layers } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { DashboardTypeTabs } from '@/components/dashboard/DashboardTypeTabs'

export interface LandLot {
  id: string
  no_lot: string
  negeri: string | null
  daerah: string | null
  bandar_mukim: string | null
  tempat: string | null
  luas_meter_persegi: number | null
  anggaran_nilaian: number | null
}

function formatArea(n: number | null) {
  if (!n) return '—'
  return new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 }).format(n) + ' m²'
}

/**
 * Kandungan tab Tanah MD di dashboard: ringkasan lot tanah
 * (bilangan, keluasan, nilai cagaran) + senarai lot.
 */
export function LandOverview({ lots }: { lots: LandLot[] }) {
  const totalNilai = lots.reduce((s, t) => s + (Number(t.anggaran_nilaian) || 0), 0)
  const totalLuas = lots.reduce((s, t) => s + (Number(t.luas_meter_persegi) || 0), 0)

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6 max-w-[1600px] font-dm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/70 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold border border-emerald-500/20 bg-emerald-50 text-emerald-700">
              <Landmark size={12} />
              Tanah MD (JV) &bull; Land Registry
            </span>
          </div>
          <h1 className="text-2xl sm:text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tracking-tight text-slate-900">
            Land Overview
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Registered land lots, total area and collateral coverage.
          </p>
        </div>
        <Link
          href="/dashboard/fasiliti?kategori=tanah_lot"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0066FF] text-white text-xs font-bold hover:bg-[#0048CC] transition-all duration-200 shadow-xs font-fustat"
        >
          <MapPin size={14} />
          View All Land
        </Link>
      </div>

      <DashboardTypeTabs />

      {/* Land KPI Cards */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 sm:gap-4">
        <div className="min-w-0 overflow-hidden p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Land Lots
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <Layers size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tabular-nums leading-none text-slate-900 tracking-tight">
            {lots.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Registered lots</p>
        </div>
        <div className="min-w-0 overflow-hidden p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Area
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#0066FF]/10 text-[#0066FF] flex items-center justify-center">
              <Ruler size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tabular-nums leading-none text-slate-900 tracking-tight break-words">
            {formatArea(totalLuas)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Combined lot area</p>
        </div>
        <div className="min-w-0 overflow-hidden p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Collateral Value
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Landmark size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tabular-nums leading-none text-slate-900 tracking-tight break-words">
            {formatCurrency(totalNilai)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Estimated total value</p>
        </div>
      </div>

      {/* Lots Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70">
          <h2 className="text-base font-fustat font-bold text-slate-900">
            Registered Lots ({lots.length})
          </h2>
        </div>
        {lots.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-10">No land lots registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/70 text-slate-400 uppercase tracking-wider bg-slate-50/60 text-[10px] font-bold">
                  <th className="px-4 py-3.5">No. Lot</th>
                  <th className="px-4 py-3.5">Location</th>
                  <th className="px-4 py-3.5 text-right">Area</th>
                  <th className="px-4 py-3.5 text-right">Est. Value</th>
                  <th className="px-4 py-3.5 text-center" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {lots.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3.5 font-mono font-bold text-[#0066FF]">{t.no_lot}</td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {[t.tempat, t.bandar_mukim, t.daerah, t.negeri]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700">
                      {formatArea(t.luas_meter_persegi)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                      {t.anggaran_nilaian ? formatCurrency(t.anggaran_nilaian) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Link
                        href={`/dashboard/tanah-jv/${t.id}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#0066FF] hover:border-[#0066FF]/30 transition-colors"
                        aria-label={`Open lot ${t.no_lot}`}
                      >
                        <ArrowUpRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
