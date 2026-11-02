'use client'

import React, { useState } from 'react'
import { usePathname } from 'next/navigation'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { TopBar } from '@/components/dashboard/TopBar'
import { PageTransitionShell } from '@/components/dashboard/PageTransitionShell'
import { IdleLogoutGuard } from '@/components/auth/IdleLogoutGuard'
import { TabLogoutGuard } from '@/components/auth/TabLogoutGuard'
import type { SusulanNotification } from '@/lib/notifications'
import type { User } from '@/types'

interface DashboardShellProps {
  user: User
  children: React.ReactNode
  notificationsPromise?: Promise<SusulanNotification[]>
}

export function DashboardShell({
  user,
  children,
  notificationsPromise = Promise.resolve([]),
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  void usePathname()

  return (
    <div className="flex h-dvh min-h-[100dvh] overflow-hidden bg-[#F9FAFB]">
      {/* Desktop Sidebar — slim (210px) & flush to the left */}
      <div
        className="hidden lg:block h-full flex-shrink-0 w-[210px]"
        style={{
          viewTransitionName: 'traceo-sidebar',
        }}
      >
        <Sidebar user={user} />
      </div>

      {/* Mobile Drawer Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex-1 max-w-[240px] w-full h-full shadow-2xl z-10 bg-white">
            <Sidebar user={user} onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar
          user={user}
          notificationsPromise={notificationsPromise}
          onMenuToggle={() => setMobileOpen(true)}
        />
        <main className="flex-1 overflow-y-auto bg-[#F9FAFB]">
          <div className="w-full max-w-[1520px] mx-auto px-4 py-3.5 sm:px-6 sm:py-4">
            <PageTransitionShell>{children}</PageTransitionShell>
          </div>
        </main>
      </div>
      <IdleLogoutGuard />
      <TabLogoutGuard />
    </div>
  )
}
