'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Building2,
  Landmark,
  Users,
  ClipboardCheck,
  LogOut,
  Sparkles,
  Crown,
  CalendarDays,
  FileCheck2,
  Stamp,
  History,
} from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { getRoleLabel } from '@/lib/auth/permissions'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@/types'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>
  badge?: number
  roles: string[]
  group: string
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Overview',
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['superadmin', 'admin', 'pengurus', 'pegawai_susulan', 'viewer'],
    group: 'Portfolio',
  },
  {
    label: 'Facilities',
    href: '/dashboard/fasiliti',
    icon: Building2,
    roles: ['superadmin', 'admin', 'pengurus', 'pegawai_susulan', 'viewer'],
    group: 'Portfolio',
  },
  {
    label: 'Collateral Assets',
    href: '/dashboard/aset',
    icon: Landmark,
    roles: ['superadmin', 'admin', 'pengurus', 'pegawai_susulan', 'viewer'],
    group: 'Portfolio',
  },
  {
    label: 'Summary — JV',
    href: '/dashboard/summary',
    icon: FileCheck2,
    roles: ['superadmin', 'admin', 'pengurus', 'viewer'],
    group: 'Portfolio',
  },
  {
    label: 'Follow Up Calendar',
    href: '/dashboard/susulan',
    icon: CalendarDays,
    roles: ['superadmin', 'admin', 'pengurus', 'pegawai_susulan'],
    group: 'Operations',
  },
  {
    label: 'Approval',
    href: '/dashboard/approvals',
    icon: ClipboardCheck,
    roles: ['superadmin', 'admin', 'pengurus'],
    group: 'Operations',
  },
  {
    label: 'Audit Trail',
    href: '/dashboard/audit',
    icon: History,
    roles: ['superadmin', 'admin'],
    group: 'Administration',
  },
  {
    label: 'Users',
    href: '/dashboard/users',
    icon: Users,
    roles: ['superadmin', 'admin'],
    group: 'Administration',
  },
]

export function Sidebar({
  user,
  onClose,
  className,
}: {
  user: User
  onClose?: () => void
  className?: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const handleSignOut = async () => {
    if (onClose) onClose()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const role = user.peranan
  const navItems = NAV_ITEMS.filter((item) => item.roles.includes(role)).map((item) => {
    if (role === 'pegawai_susulan' && item.href === '/dashboard/fasiliti') {
      return { ...item, label: 'My Facilities' }
    }
    return item
  })

  // Group navItems
  const groups: Record<string, typeof navItems> = {}
  const groupOrder: string[] = []
  navItems.forEach((item) => {
    if (!groups[item.group]) {
      groups[item.group] = []
      groupOrder.push(item.group)
    }
    groups[item.group].push(item)
  })

  return (
    <aside
      className={cn(
        'flex flex-col h-full w-[210px] overflow-hidden',
        'border-r border-[#E5E7EB] bg-white',
        className
      )}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between h-[54px] px-3.5 border-b border-[#E5E7EB] bg-white flex-shrink-0">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[#18181B] hover:opacity-85 transition-opacity"
          aria-label="Traceo home"
        >
          <span className="flex items-center justify-center w-7 h-7 rounded-[2px] bg-[#18181B] text-white shadow-xs">
            <Stamp size={14} strokeWidth={1.6} aria-hidden />
          </span>
          <span
            className="text-[14px] font-black tracking-[0.14em] uppercase"
            style={{ fontFamily: 'var(--font-cinzel), Georgia, serif' }}
          >
            TRACEO
          </span>
        </Link>

        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[2px] text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            aria-label="Close sidebar"
          >
            &times;
          </button>
        )}
      </div>

      {/* Superadmin command center shortcut */}
      {role === 'superadmin' && (
        <div className="pt-2.5 pb-1 px-2.5 flex-shrink-0">
          <Link
            href="/dashboard/superadmin"
            className={cn(
              'flex items-center gap-2 px-2.5 py-1.5 rounded-[2px] text-[11px] font-bold uppercase tracking-wider transition-all',
              pathname === '/dashboard/superadmin'
                ? 'bg-[#18181B] text-white border-l-2 border-[#B3261E]'
                : 'text-amber-800 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/15'
            )}
          >
            <Crown size={13} className="text-amber-600 flex-shrink-0" />
            <span className="truncate">Command Center</span>
          </Link>
        </div>
      )}

      {/* Main navigation — grouped sections */}
      <nav className="flex-1 px-2.5 py-2.5 overflow-y-auto" aria-label="Main navigation">
        {groupOrder.map((groupName, gi) => (
          <div key={groupName} className={gi > 0 ? 'mt-3.5' : ''}>
            <p className="px-2 mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#A1A1AA]">
              {groupName}
            </p>
            <div className="space-y-0.5">
              {groups[groupName].map((item) => {
                const Icon = item.icon
                const isActive =
                  item.href === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-2.5 px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150 rounded-[2px]',
                      isActive
                        ? 'bg-[#F8F9FA] text-[#18181B] font-semibold border-l-2 border-[#B3261E]'
                        : 'text-[#52525B] hover:text-[#18181B] hover:bg-[#F8F9FA]'
                    )}
                  >
                    <Icon
                      size={15}
                      strokeWidth={isActive ? 2 : 1.6}
                      className={cn(
                        'flex-shrink-0',
                        isActive ? 'text-[#B3261E]' : 'text-[#71717A]'
                      )}
                    />
                    <span className="truncate flex-1 tracking-tight">{item.label}</span>
                    {isActive && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#B3261E] flex-shrink-0"
                        aria-hidden
                      />
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}

        {/* AI Assistant */}
        <div className="mt-3.5">
          <p className="px-2 mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#A1A1AA]">
            Tools
          </p>
          <Link
            href="/dashboard/assistant"
            className={cn(
              'flex items-center gap-2.5 px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150 rounded-[2px]',
              pathname === '/dashboard/assistant'
                ? 'bg-[#F8F9FA] text-[#18181B] font-semibold border-l-2 border-[#B3261E]'
                : 'text-[#52525B] hover:text-[#18181B] hover:bg-[#F8F9FA]'
            )}
          >
            <Sparkles
              size={15}
              strokeWidth={pathname === '/dashboard/assistant' ? 2 : 1.6}
              className={cn(
                'flex-shrink-0',
                pathname === '/dashboard/assistant' ? 'text-[#B3261E]' : 'text-[#71717A]'
              )}
            />
            <span className="truncate flex-1 tracking-tight">AI Assistant</span>
            {pathname === '/dashboard/assistant' && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#B3261E] flex-shrink-0"
                aria-hidden
              />
            )}
          </Link>
        </div>
      </nav>

      {/* User section */}
      <div className="border-t border-[#E5E7EB] bg-white flex-shrink-0 px-2.5 pb-2.5 pt-2">
        <Link
          href="/dashboard/profil"
          className="flex items-center gap-2 px-2 py-1.5 rounded-[2px] hover:bg-[#F8F9FA] transition-colors group"
        >
          <div
            className={cn(
              'w-7 h-7 rounded-[2px] flex items-center justify-center flex-shrink-0 border',
              user.peranan === 'superadmin'
                ? 'bg-amber-50 text-amber-700 border-amber-300/60'
                : 'bg-[#18181B] text-white border-[#18181B]'
            )}
          >
            {user.peranan === 'superadmin' ? (
              <Crown size={12} className="text-amber-600" />
            ) : (
              <span className="text-[9px] font-bold tracking-tight">{getInitials(user.nama)}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] font-semibold text-[#18181B] truncate leading-tight">
              {user.nama}
            </p>
            <p className="text-[9px] text-[#71717A] truncate leading-tight tracking-[0.03em] uppercase">
              {getRoleLabel(user.peranan)}
            </p>
          </div>
        </Link>

        <button
          onClick={handleSignOut}
          className="mt-0.5 w-full flex items-center gap-2 px-2 py-1 rounded-[2px] text-[12px] font-medium text-[#52525B] hover:bg-[#FEF2F2] hover:text-[#B3261E] transition-all duration-150"
        >
          <LogOut size={13} className="flex-shrink-0" />
          Sign out
        </button>

        {/* Creator Branding */}
        <div
          className="mt-2 pt-1.5 border-t border-[#E5E7EB] flex items-center justify-between px-1"
          style={{ fontSize: '8.5px', letterSpacing: '0.06em' }}
        >
          <span className="text-[#71717A] uppercase">System Architect</span>
          <span
            className="font-bold text-[#B3261E] tracking-tight"
            style={{ fontFamily: 'var(--font-cinzel), Georgia, serif', fontSize: '9.5px' }}
          >
            @syaakiirr
          </span>
        </div>
      </div>
    </aside>
  )
}
