'use client'

import { useState, useRef, useEffect, Suspense, use } from 'react'
import Link from 'next/link'
import { Bell, Menu, AlertTriangle, Gavel, CheckCircle2 } from 'lucide-react'
import type { User } from '@/types'
import { getRoleLabel } from '@/lib/auth/permissions'
import type { SusulanNotification } from '@/lib/notifications'

interface TopBarProps {
  user: User
  notificationsPromise?: Promise<SusulanNotification[]>
  onMenuToggle?: () => void
}

const STATUS_META: Record<
  string,
  { label: string; color: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  tunggakan: {
    label: 'Arrears',
    color: 'text-[#B3261E] bg-[#FEF2F2]',
    icon: AlertTriangle,
  },
  tindakan_guaman: {
    label: 'Legal Action',
    color: 'text-[#B3261E] bg-[#FEF2F2]',
    icon: Gavel,
  },
  aktif: { label: 'Active', color: 'text-[#16A34A] bg-[#F0FDF4]', icon: CheckCircle2 },
  selesai: { label: 'Completed', color: 'text-[#52525B] bg-[#F4F4F5]', icon: CheckCircle2 },
}

export function TopBar({ user, notificationsPromise, onMenuToggle }: TopBarProps) {
  return (
    <header className="h-[54px] flex-shrink-0 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30 bg-white border-b border-[#E5E7EB]">
      {/* Left: Hamburger + greeting */}
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <button
            onClick={onMenuToggle}
            className="lg:hidden min-h-[36px] min-w-[36px] p-1.5 inline-flex items-center justify-center rounded-[2px] border border-[#E5E7EB] text-[#52525B] hover:text-[#18181B] hover:bg-[#F8F9FA] transition-colors"
            aria-label="Open menu"
          >
            <Menu size={16} />
          </button>
        )}
        <div className="text-[12.5px] text-[#71717A]">
          <span>Welcome, </span>
          <span
            className="font-bold text-[#18181B]"
            style={{ fontFamily: 'var(--font-cinzel), Georgia, serif' }}
          >
            {user.nama}
          </span>
        </div>
      </div>

      {/* Right: Role indicator + Notifications bell */}
      <div className="flex items-center gap-2 sm:gap-3">
        <span
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.12em] bg-[#18181B] text-white rounded-[2px] shadow-xs"
        >
          {getRoleLabel(user.peranan)}
        </span>

        {/* Notifications trigger */}
        {notificationsPromise ? (
          <Suspense fallback={<NotificationBellFallback />}>
            <NotificationBell notificationsPromise={notificationsPromise} />
          </Suspense>
        ) : null}
      </div>
    </header>
  )
}

function NotificationBellFallback() {
  return (
    <button
      disabled
      className="relative min-w-[36px] min-h-[36px] w-8 h-8 flex items-center justify-center rounded-[2px] border border-[#E5E7EB] text-[#A1A1AA] opacity-50 bg-white"
      aria-label="Loading notifications"
    >
      <Bell size={14} />
    </button>
  )
}

function NotificationBell({
  notificationsPromise,
}: {
  notificationsPromise: Promise<SusulanNotification[]>
}) {
  const notifications = use(notificationsPromise)
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const count = notifications.length

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen(!open)}
        aria-label={`Notifications: ${count} pending`}
        aria-expanded={open}
        className="relative min-w-[36px] min-h-[36px] w-8 h-8 flex items-center justify-center rounded-[2px] border border-[#E5E7EB] text-[#52525B] hover:text-[#18181B] hover:bg-[#F8F9FA] transition-colors bg-white shadow-xs"
      >
        <Bell size={14} />
        {count > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 flex items-center justify-center text-[8.5px] font-bold rounded-[2px] bg-[#B3261E] text-white border-1.5 border-white"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] sm:w-96 overflow-hidden z-50 animate-page-fade bg-white border border-[#E5E7EB] rounded-[2px] shadow-lg"
        >
          {/* Panel header */}
          <div
            className="flex items-center justify-between px-4 py-2.5 border-b border-[#E5E7EB] bg-[#F8F9FA]"
          >
            <p
              className="text-[11px] font-bold uppercase tracking-[0.10em] text-[#18181B]"
              style={{ fontFamily: 'var(--font-cinzel), Georgia, serif' }}
            >
              Notifications
            </p>
            <span className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#71717A]">
              {count} pending
            </span>
          </div>

          <div className="max-h-[320px] overflow-y-auto">
            {count === 0 ? (
              <div className="px-4 py-8 text-center">
                <CheckCircle2 size={18} className="mx-auto mb-2 text-[#16A34A]" />
                <p className="text-[11px] text-[#71717A]">No facilities requiring attention.</p>
              </div>
            ) : (
              <ul>
                {notifications.map((n, i) => {
                  const meta = STATUS_META[n.status_fasiliti] ?? STATUS_META.aktif
                  const Icon = meta.icon
                  return (
                    <li
                      key={n.id}
                      className={i < notifications.length - 1 ? 'border-b border-[#E5E7EB]' : ''}
                    >
                      <Link
                        href={`/dashboard/fasiliti/${n.id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-[#F8F9FA]"
                      >
                        <span
                          className={`mt-0.5 p-1 rounded-[2px] flex-shrink-0 ${meta.color}`}
                        >
                          <Icon size={13} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#18181B] truncate">
                            {n.nama_peminjam || n.kod_rujukan || 'Facility'}
                          </p>
                          <p className="text-[10px] text-[#71717A] mt-0.5">
                            Status:{' '}
                            <span className="font-medium text-[#18181B]">
                              {meta.label}
                            </span>
                          </p>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {count > 0 && (
            <div className="p-2 border-t border-[#E5E7EB] bg-[#F8F9FA]">
              <Link
                href="/dashboard/susulan"
                onClick={() => setOpen(false)}
                className="w-full min-h-[32px] flex items-center justify-center text-[10px] font-bold uppercase tracking-[0.08em] text-[#18181B] hover:text-[#B3261E] transition-colors"
              >
                View all legal actions &rarr;
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
