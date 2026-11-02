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
    <div className="registry-dashboard">
      {/* Header */}
      <div className="registry-heading">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] text-[11.5px] font-bold border border-[#D6CFC2] bg-[#EAEDE4] text-[#526247]">
              <Landmark size={12} />
              Tanah MD (JV) &bull; Land Registry
            </span>
          </div>
          <h1 className="text-2xl sm:text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tracking-tight text-[#211E17]">
            Land Overview
          </h1>
          <p className="text-xs text-[#625B4E] mt-1">
            Registered land lots, total area and collateral coverage.
          </p>
        </div>
        <Link
          href="/dashboard/fasiliti?kategori=tanah_lot"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#211E17] text-white text-xs font-bold hover:bg-[#211E17] transition-all duration-200  font-[family-name:var(--font-archivo)]"
        >
          <MapPin size={14} />
          View All Land
        </Link>
      </div>

      <DashboardTypeTabs />

      {/* Land KPI Cards */}
      <div className="registry-kpi-grid registry-kpi-3">
        <div className="min-w-0 overflow-hidden p-5 rounded-[2px] bg-white border border-[#E5E7EB]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Total Land Lots
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center">
              <Layers size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none text-[#18181B] tracking-tight">
            {lots.length}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Registered lots</p>
        </div>
        <div className="min-w-0 overflow-hidden p-5 rounded-[2px] bg-white border border-[#E5E7EB]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Total Area
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#18181B]/10 text-[#18181B] flex items-center justify-center">
              <Ruler size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none text-[#18181B] tracking-tight break-words">
            {formatArea(totalLuas)}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Combined lot area</p>
        </div>
        <div className="min-w-0 overflow-hidden p-5 rounded-[2px] bg-white border border-[#E5E7EB]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Collateral Value
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#FFFBEB] text-[#D97706] flex items-center justify-center">
              <Landmark size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none text-[#18181B] tracking-tight break-words">
            {formatCurrency(totalNilai)}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Estimated total value</p>
        </div>
      </div>

      {/* Lots Table */}
      <div className="bg-white rounded-[2px] border border-[#E5E7EB] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-base font-[family-name:var(--font-archivo)] font-bold text-[#18181B]">
            Registered Lots ({lots.length})
          </h2>
        </div>
        {lots.length === 0 ? (
          <p className="text-xs text-[#71717A] text-center py-10">No land lots registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#71717A] uppercase tracking-wider bg-[#F8F9FA] text-[10px] font-bold">
                  <th className="px-4 py-3.5">No. Lot</th>
                  <th className="px-4 py-3.5">Location</th>
                  <th className="px-4 py-3.5 text-right">Area</th>
                  <th className="px-4 py-3.5 text-right">Est. Value</th>
                  <th className="px-4 py-3.5 text-center" />
                </tr>
              </thead>
              <tbody className="divide-y border-[#E5E7EB]">
                {lots.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F8F9FA] transition-colors">
                    <td className="px-4 py-3.5 font-[family-name:var(--font-archivo)] font-bold text-[#18181B]">{t.no_lot}</td>
                    <td className="px-4 py-3.5 text-[#18181B]">
                      {[t.tempat, t.bandar_mukim, t.daerah, t.negeri]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-[family-name:var(--font-archivo)] text-[#18181B]">
                      {formatArea(t.luas_meter_persegi)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-[family-name:var(--font-archivo)] font-bold text-[#18181B]">
                      {t.anggaran_nilaian ? formatCurrency(t.anggaran_nilaian) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Link
                        href={`/dashboard/tanah-jv/${t.id}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-[2px] bg-white border border-[#E5E7EB] text-[#52525B] hover:text-[#18181B] hover:border-[#18181B]/30 transition-colors"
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
