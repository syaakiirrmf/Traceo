'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { LayoutGrid, Building2, MapPinned, Wallet, Landmark } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DASHBOARD_TYPES, parseDashboardType, type DashboardType } from '@/lib/dashboard-types'

const TAB_ICONS: Record<DashboardType, React.ElementType> = {
  all: LayoutGrid,
  jv_syarikat: Building2,
  jv_tanah: MapPinned,
  pinjaman_individu: Wallet,
  tanah: Landmark,
}

/**
 * Tab pecahan dashboard mengikut jenis (All / Company JV / Land JV /
 * Personal Loan / Tanah MD). Navigasi via ?type= — data ditapis server-side.
 */
export function DashboardTypeTabs() {
  const searchParams = useSearchParams()
  const active = parseDashboardType(searchParams.get('type'))

  return (
    <div
      role="tablist"
      aria-label="Dashboard breakdown by type"
      className="registry-tabs"
    >
      {DASHBOARD_TYPES.map((t) => {
        const Icon = TAB_ICONS[t.key]
        const isActive = t.key === active
        return (
          <Link
            key={t.key}
            role="tab"
            aria-selected={isActive}
            href={t.key === 'all' ? '/dashboard' : `/dashboard?type=${t.key}`}
            className={cn(
              'registry-tab',
              isActive
                ? 'registry-tab-active'
                : ''
            )}
          >
            <Icon size={14} className="flex-shrink-0" />
            {t.label}
          </Link>
        )
      })}
    </div>
  )
}
