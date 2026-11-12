'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { formatDate, getInitials } from '@/lib/utils'
import { TableSearch, TableSelect } from '@/components/table/TableSearch'
import { Pagination } from '@/components/table/Pagination'
import { Modal } from '@/components/ui/modal'
import {
  describeAudit,
  auditEntityHref,
  formatAuditValue,
  fieldLabel,
} from '@/lib/audit-describe'
import {
  PlusCircle,
  Pencil,
  Trash2,
  FileText,
  FileSpreadsheet,
  ShieldCheck,
  UserCheck,
  UserCog,
  Eye,
  Copy,
  Check,
  ArrowUpDown,
  Filter,
  Layers,
  Building2,
  MapPin,
  CalendarDays,
  FileDown,
  User,
} from 'lucide-react'
import type { LogAudit } from '@/types'

const PAGE_SIZE = 12

interface ActionMeta {
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  badgeStyle: string
}

const ACTION_CONFIG: Record<string, ActionMeta> = {
  cipta_fasiliti: {
    label: 'Create Facility',
    icon: PlusCircle,
    badgeStyle: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  edit_fasiliti: {
    label: 'Edit Facility',
    icon: Pencil,
    badgeStyle: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  padam_fasiliti: {
    label: 'Delete Facility',
    icon: Trash2,
    badgeStyle: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
  cipta_susulan: {
    label: 'Add Follow-up',
    icon: PlusCircle,
    badgeStyle: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  edit_susulan: {
    label: 'Edit Follow-up',
    icon: Pencil,
    badgeStyle: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  padam_susulan: {
    label: 'Delete Follow-up',
    icon: Trash2,
    badgeStyle: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
  jana_kronologi: {
    label: 'Generate Chronology',
    icon: FileText,
    badgeStyle: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20',
  },
  eksport_excel: {
    label: 'Export Excel',
    icon: FileSpreadsheet,
    badgeStyle: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  eksport_ringkasan: {
    label: 'Export Summary',
    icon: FileText,
    badgeStyle: 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20',
  },
  cipta_pengguna: {
    label: 'Create User',
    icon: UserCog,
    badgeStyle: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20',
  },
  kemaskini_status_pengguna: {
    label: 'Toggle User Status',
    icon: UserCheck,
    badgeStyle: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  kemaskini_peranan: {
    label: 'Update Role',
    icon: ShieldCheck,
    badgeStyle: 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20',
  },
  kemaskini_pengguna: {
    label: 'Update User',
    icon: UserCog,
    badgeStyle: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20',
  },
  kemaskini_pegawai: {
    label: 'Assign Officer',
    icon: User,
    badgeStyle: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  lulus_susulan: {
    label: 'Decide Follow-up',
    icon: Check,
    badgeStyle: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20',
  },
  cipta_tanah_jv: {
    label: 'Register Land',
    icon: MapPin,
    badgeStyle: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  edit_tanah_jv: {
    label: 'Edit Land',
    icon: Pencil,
    badgeStyle: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  padam_tanah_jv: {
    label: 'Delete Land',
    icon: Trash2,
    badgeStyle: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
  tambah_bayaran: {
    label: 'Record Payment',
    icon: PlusCircle,
    badgeStyle: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  kemaskini_bayaran: {
    label: 'Edit Payment',
    icon: Pencil,
    badgeStyle: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  padam_bayaran: {
    label: 'Delete Payment',
    icon: Trash2,
    badgeStyle: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
  tambah_perbelanjaan: {
    label: 'Record Expense',
    icon: PlusCircle,
    badgeStyle: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  kemaskini_perbelanjaan: {
    label: 'Edit Expense',
    icon: Pencil,
    badgeStyle: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  padam_perbelanjaan: {
    label: 'Delete Expense',
    icon: Trash2,
    badgeStyle: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
  tambah_lampiran: {
    label: 'Upload Attachment',
    icon: FileDown,
    badgeStyle: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  padam_lampiran: {
    label: 'Delete Attachment',
    icon: Trash2,
    badgeStyle: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
  kemaskini_profil: {
    label: 'Update Own Profile',
    icon: User,
    badgeStyle:
      'bg-[var(--color-surface-raised)] text-[var(--color-text-secondary)] border-[var(--color-border)]',
  },
  tukar_kata_laluan: {
    label: 'Change Password',
    icon: ShieldCheck,
    badgeStyle: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
}

const ENTITY_CONFIG: Record<
  string,
  { label: string; icon: React.ComponentType<{ size?: number; className?: string }>; style: string }
> = {
  fasiliti: {
    label: 'Facility',
    icon: Building2,
    style:
      'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  },
  tanah_jv: {
    label: 'Land JV',
    icon: MapPin,
    style:
      'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  susulan: {
    label: 'Follow-up',
    icon: CalendarDays,
    style:
      'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  users: {
    label: 'User Account',
    icon: User,
    style:
      'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  },
  user: {
    label: 'User Account',
    icon: User,
    style:
      'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  },
  lampiran: {
    label: 'Attachment',
    icon: FileDown,
    style:
      'bg-slate-100 text-slate-600 dark:bg-slate-800/40 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
  bayaran: {
    label: 'Payment',
    icon: FileSpreadsheet,
    style:
      'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  perbelanjaan: {
    label: 'Expense',
    icon: FileSpreadsheet,
    style:
      'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
}

type CategoryTab = 'all' | 'fasiliti' | 'tanah_jv' | 'susulan' | 'exports' | 'users'

// Kunci id dalaman yang tidak dipapar sebagai baris maklumat (ada pautan khas).
const HIDDEN_DETAIL_KEYS = new Set(['perubahan', 'fasiliti_id', 'tanah_id', 'susulan_id'])

/** Isi modal: ayat ringkas + perubahan medan + maklumat + pautan rekod. */
function AuditDetailBody({ log }: { log: LogAudit }) {
  const butiran = (log.butiran ?? {}) as Record<string, unknown>
  const actorName = log.user?.nama ?? 'System'
  const perubahan = (butiran.perubahan ?? {}) as Record<string, { dari: unknown; ke: unknown }>
  const perubahanEntries = Object.entries(perubahan)
  const infoEntries = Object.entries(butiran).filter(
    ([k, v]) =>
      !HIDDEN_DETAIL_KEYS.has(k) &&
      v !== null &&
      v !== undefined &&
      v !== '' &&
      typeof v !== 'object'
  )
  const entityLink = auditEntityHref(log.entiti_jenis, log.entiti_id, butiran)
  const isPadam = log.tindakan.startsWith('padam_')

  return (
    <div className="space-y-4 text-xs font-dm">
      {/* Ringkasan: siapa buat apa */}
      <div className="p-3.5 rounded-xl bg-[var(--color-brand-subtle)] border border-[var(--color-brand)]/20">
        <p className="font-bold text-sm text-[var(--color-text-primary)] leading-relaxed">
          {describeAudit(log.tindakan, actorName, butiran)}
        </p>
        <p className="font-mono text-[11px] text-[var(--color-text-secondary)] mt-1">
          {formatDate(log.tarikh, 'dd MMMM yyyy, HH:mm:ss')}
          {log.user?.emel ? ` · ${log.user.emel}` : ''}
        </p>
      </div>

      {/* Perubahan medan: dari → ke */}
      {perubahanEntries.length > 0 ? (
        <div>
          <span className="text-[10px] uppercase font-bold text-[var(--color-text-tertiary)] tracking-wider block mb-1.5">
            Field Changes ({perubahanEntries.length})
          </span>
          <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] overflow-hidden">
            {perubahanEntries.map(([medan, d]) => (
              <div key={medan} className="px-3 py-2 bg-[var(--color-surface)]">
                <p className="font-bold text-[var(--color-text-primary)]">{fieldLabel(medan)}</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 line-through decoration-rose-400/60 break-all">
                    {formatAuditValue(medan, d.dari)}
                  </span>
                  <span className="text-[var(--color-text-tertiary)]">→</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold break-all">
                    {formatAuditValue(medan, d.ke)}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Maklumat lain */}
      {infoEntries.length > 0 ? (
        <div>
          <span className="text-[10px] uppercase font-bold text-[var(--color-text-tertiary)] tracking-wider block mb-1.5">
            Details
          </span>
          <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] overflow-hidden">
            {infoEntries.map(([k, v]) => (
              <div
                key={k}
                className="flex items-start justify-between gap-3 px-3 py-2 bg-[var(--color-surface)]"
              >
                <span className="font-semibold text-[var(--color-text-secondary)] shrink-0">
                  {fieldLabel(k)}
                </span>
                <span className="font-mono text-[11px] text-[var(--color-text-primary)] text-right break-all">
                  {formatAuditValue(k, v)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {perubahanEntries.length === 0 && infoEntries.length === 0 ? (
        <p className="text-[11px] italic text-[var(--color-text-tertiary)] rounded-xl border border-dashed border-[var(--color-border)] p-3 text-center">
          No detailed info was recorded for this older event (details are only stored for
          newer actions).
        </p>
      ) : null}

      {/* Pautan ke rekod */}
      <div className="flex items-center gap-2 flex-wrap">
        {entityLink && !isPadam ? (
          <Link
            href={entityLink.href}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-brand)] text-white text-xs font-bold hover:opacity-90 transition-opacity min-h-[44px]"
          >
            {entityLink.label} →
          </Link>
        ) : null}
        {isPadam ? (
          <span className="text-[11px] text-[var(--color-text-tertiary)] italic">
            Record has been deleted — no link available.
          </span>
        ) : null}
        <span className="ml-auto font-mono text-[10px] text-[var(--color-text-tertiary)] truncate max-w-[220px]" title={log.entiti_id ?? ''}>
          {log.entiti_jenis} · {log.entiti_id ? `${log.entiti_id.slice(0, 8)}…` : '—'}
        </span>
      </div>

      {/* JSON mentah (forensik) */}
      <details className="rounded-xl border border-[var(--color-border)] overflow-hidden">
        <summary className="px-3 py-2 text-[11px] font-bold text-[var(--color-text-secondary)] cursor-pointer hover:bg-[var(--color-surface-raised)] transition-colors list-none">
          Raw JSON ▾
        </summary>
        <pre className="p-3.5 bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-56 leading-relaxed border-t border-slate-800">
          {JSON.stringify(log.butiran ?? {}, null, 2)}
        </pre>
      </details>
    </div>
  )
}

export function AuditTable({ logs }: { logs: LogAudit[] }) {
  const [query, setQuery] = useState('')
  const [activeTab, setActiveTab] = useState<CategoryTab>('all')
  const [actionFilter, setActionFilter] = useState('')
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')
  const [page, setPage] = useState(1)
  const [selectedLog, setSelectedLog] = useState<LogAudit | null>(null)
  const [copied, setCopied] = useState(false)

  // Unique actions list for dropdown filter
  const actionOptions = useMemo(() => {
    const actions = Array.from(new Set(logs.map((l) => l.tindakan).filter(Boolean)))
    return [
      { value: '', label: 'All Action Types' },
      ...actions.map((a) => ({
        value: a,
        label: ACTION_CONFIG[a]?.label ?? a,
      })),
    ]
  }, [logs])

  // Filtered & Sorted logs
  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase()

    return logs.filter((log) => {
      // 1. Category Tab Filter
      if (activeTab === 'fasiliti' && log.entiti_jenis !== 'fasiliti') return false
      if (activeTab === 'tanah_jv' && log.entiti_jenis !== 'tanah_jv') return false
      if (activeTab === 'susulan' && log.entiti_jenis !== 'susulan') return false
      if (activeTab === 'users' && log.entiti_jenis !== 'user' && log.entiti_jenis !== 'users')
        return false
      if (
        activeTab === 'exports' &&
        !['jana_kronologi', 'eksport_excel', 'eksport_ringkasan'].includes(log.tindakan)
      )
        return false

      // 2. Action Filter
      if (actionFilter && log.tindakan !== actionFilter) return false

      // 3. Search Query
      if (q) {
        const actionLabel = ACTION_CONFIG[log.tindakan]?.label ?? log.tindakan
        const haystack = [
          log.user?.nama,
          log.user?.emel,
          actionLabel,
          log.tindakan,
          log.entiti_jenis,
          log.butiran ? JSON.stringify(log.butiran) : '',
        ]
          .map((v) => String(v ?? ''))
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }

      return true
    })
  }, [logs, activeTab, actionFilter, query])

  const sortedLogs = useMemo(() => {
    return [...filteredLogs].sort((a, b) => {
      const timeA = new Date(a.tarikh).getTime()
      const timeB = new Date(b.tarikh).getTime()
      return sortOrder === 'desc' ? timeB - timeA : timeA - timeB
    })
  }, [filteredLogs, sortOrder])

  // Pagination
  const totalPages = Math.max(1, Math.ceil(sortedLogs.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageLogs = sortedLogs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const handleCopyJson = () => {
    if (!selectedLog) return
    navigator.clipboard.writeText(JSON.stringify(selectedLog, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const formatDetailPreview = (log: LogAudit) => {
    if (!log.butiran || Object.keys(log.butiran).length === 0) {
      return (
        <span className="text-[11px] text-[var(--color-text-tertiary)] italic">
          No additional payload
        </span>
      )
    }

    const b = log.butiran as Record<string, unknown>

    if (b.filename || b.format) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-primary)]">
          <FileDown size={12} className="text-[var(--color-brand)]" />
          <strong className="uppercase">{String(b.format ?? 'DOC')}</strong>:{' '}
          {String(b.filename ?? '')}
        </span>
      )
    }

    if (b.kod_rujukan) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--color-text-primary)]">
          <span className="text-[var(--color-text-tertiary)]">Ref:</span> {String(b.kod_rujukan)}
          {typeof b.jumlah === 'number' || typeof b.jumlah_keluar === 'number' ? (
            <span className="text-[var(--color-text-tertiary)]">
              · {formatAuditValue('jumlah', (b.jumlah ?? b.jumlah_keluar) as number)}
            </span>
          ) : null}
        </span>
      )
    }

    if (b.no_lot) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--color-text-primary)]">
          <span className="text-[var(--color-text-tertiary)]">Lot:</span> {String(b.no_lot)}
        </span>
      )
    }

    if (b.perkara) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-text-primary)]">
          <span className="text-[var(--color-text-tertiary)]">Expense:</span>
          <span className="font-medium truncate max-w-[220px]">{String(b.perkara)}</span>
        </span>
      )
    }

    if (b.fail) {
      const names = Array.isArray(b.fail) ? b.fail.join(', ') : String(b.fail)
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-text-primary)]">
          <FileDown size={12} className="text-[var(--color-brand)]" />
          <span className="font-mono truncate max-w-[220px]">{names}</span>
        </span>
      )
    }

    if (b.keputusan) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-text-secondary)]">
          Decision:{' '}
          <strong className="font-mono text-[var(--color-text-primary)]">
            {formatAuditValue('keputusan', b.keputusan)}
          </strong>
        </span>
      )
    }

    if (b.status) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-text-secondary)]">
          Status:{' '}
          <strong className="font-mono text-[var(--color-text-primary)]">{String(b.status)}</strong>
        </span>
      )
    }

    // Default compact key values
    const entries = Object.entries(b).slice(0, 2)
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        {entries.map(([k, v]) => (
          <span
            key={k}
            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-secondary)]"
          >
            <span className="text-[var(--color-text-tertiary)]">{k}:</span>
            <span className="ml-1 text-[var(--color-text-primary)] font-medium truncate max-w-[120px]">
              {String(v)}
            </span>
          </span>
        ))}
      </div>
    )
  }

  const categoryTabs: Array<{ key: CategoryTab; label: string; count: number }> = [
    { key: 'all', label: 'All Activities', count: logs.length },
    {
      key: 'fasiliti',
      label: 'Facilities',
      count: logs.filter((l) => l.entiti_jenis === 'fasiliti').length,
    },
    {
      key: 'tanah_jv',
      label: 'Land JV',
      count: logs.filter((l) => l.entiti_jenis === 'tanah_jv').length,
    },
    {
      key: 'susulan',
      label: 'Follow-ups',
      count: logs.filter((l) => l.entiti_jenis === 'susulan').length,
    },
    {
      key: 'exports',
      label: 'Exports & PDF',
      count: logs.filter((l) =>
        ['jana_kronologi', 'eksport_excel', 'eksport_ringkasan'].includes(l.tindakan)
      ).length,
    },
    {
      key: 'users',
      label: 'Users',
      count: logs.filter((l) => l.entiti_jenis === 'user' || l.entiti_jenis === 'users').length,
    },
  ]

  if (logs.length === 0) {
    return (
      <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] shadow-xs p-12 text-center">
        <div className="w-12 h-12 rounded-full bg-[var(--color-surface-raised)] border border-[var(--color-border)] flex items-center justify-center mx-auto text-[var(--color-text-tertiary)] mb-3">
          <Layers size={20} />
        </div>
        <h3 className="text-sm font-bold text-[var(--color-text-primary)] font-fustat">
          No Audit Trail Records
        </h3>
        <p className="text-xs text-[var(--color-text-tertiary)] mt-1 max-w-sm mx-auto">
          System events such as facility updates, follow-up logs, and document downloads will appear
          here in realtime.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Category Pills Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-[var(--color-border)]">
        {categoryTabs.map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key)
                setPage(1)
              }}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-[var(--color-brand)] text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-raised)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-tertiary)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Toolbar / Search & Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 bg-[var(--color-surface)] p-3.5 rounded-xl border border-[var(--color-border)] shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1">
          <TableSearch
            value={query}
            onChange={(v) => {
              setQuery(v)
              setPage(1)
            }}
            placeholder="Search by user, email, action, entity..."
            className="w-full sm:w-80"
          />

          <TableSelect
            label="Filter Action"
            value={actionFilter}
            onChange={(v) => {
              setActionFilter(v)
              setPage(1)
            }}
            options={actionOptions}
            className="w-full sm:w-56"
          />

          {(query || actionFilter || activeTab !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setActionFilter('')
                setActiveTab('all')
                setPage(1)
              }}
              className="px-3 h-9 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-raised)] transition-colors self-end"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[var(--color-border)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-raised)] transition-colors"
          >
            <ArrowUpDown size={13} />
            <span>{sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
          </button>

          <span className="text-xs font-mono font-medium text-[var(--color-text-tertiary)]">
            {sortedLogs.length} of {logs.length} logs
          </span>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[var(--color-text-tertiary)] uppercase tracking-wider bg-[var(--color-surface-raised)] font-bold text-[10px]">
                <th className="px-4 py-3.5 w-44">Timestamp</th>
                <th className="px-4 py-3.5 min-w-[200px]">Actor / User</th>
                <th className="px-4 py-3.5 min-w-[180px]">Action Performed</th>
                <th className="px-4 py-3.5 w-36">Entity Target</th>
                <th className="px-4 py-3.5">Details / Payload</th>
                <th className="px-3 py-3.5 w-12 text-center" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
              {sortedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-[var(--color-text-tertiary)]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Filter size={20} className="opacity-40" />
                      <p className="font-medium text-xs text-[var(--color-text-secondary)]">
                        No audit records match your current filter.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('')
                          setActionFilter('')
                          setActiveTab('all')
                        }}
                        className="text-xs font-bold text-[var(--color-brand)] hover:underline mt-1"
                      >
                        Clear filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                pageLogs.map((log) => {
                  const actionMeta = ACTION_CONFIG[log.tindakan] ?? {
                    label: log.tindakan,
                    icon: ShieldCheck,
                    badgeStyle:
                      'bg-[var(--color-surface-raised)] text-[var(--color-text-secondary)] border-[var(--color-border)]',
                  }
                  const ActionIcon = actionMeta.icon
                  const entityMeta = ENTITY_CONFIG[log.entiti_jenis]

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-[var(--color-surface-raised)]/50 transition-colors group"
                    >
                      {/* Timestamp */}
                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-mono text-[11px] font-bold text-[var(--color-text-primary)]">
                          {formatDate(log.tarikh, 'dd/MM/yyyy')}
                        </div>
                        <div className="font-mono text-[10px] text-[var(--color-text-tertiary)] mt-0.5">
                          {formatDate(log.tarikh, 'HH:mm:ss a')}
                        </div>
                      </td>

                      {/* Actor / User */}
                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[var(--color-brand-subtle)] text-[var(--color-brand)] border border-[var(--color-brand)]/20 flex items-center justify-center font-bold text-[10px] shrink-0">
                            {log.user?.nama ? getInitials(log.user.nama) : 'SY'}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[var(--color-text-primary)] leading-snug truncate">
                              {log.user?.nama ?? 'System Service'}
                            </p>
                            <p className="text-[10px] text-[var(--color-text-tertiary)] font-mono truncate">
                              {log.user?.emel ?? 'auto@traceo.sys'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${actionMeta.badgeStyle}`}
                        >
                          <ActionIcon size={12} className="shrink-0" />
                          <span>{actionMeta.label}</span>
                        </span>
                      </td>

                      {/* Entity Target */}
                      <td className="px-4 py-3.5 align-middle">
                        {entityMeta ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${entityMeta.style}`}
                          >
                            <entityMeta.icon size={11} className="shrink-0" />
                            <span>{entityMeta.label}</span>
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] font-semibold text-[var(--color-text-secondary)]">
                            {log.entiti_jenis}
                          </span>
                        )}
                      </td>

                      {/* Details / Payload summary */}
                      <td className="px-4 py-3.5 align-middle">{formatDetailPreview(log)}</td>

                      {/* Quick Inspect Button */}
                      <td className="px-3 py-3.5 text-center align-middle">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          title="Inspect full audit record"
                          className="p-1.5 rounded-lg text-[var(--color-text-tertiary)] hover:text-[var(--color-brand)] hover:bg-[var(--color-surface-raised)] transition-colors"
                        >
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination */}
        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={sortedLogs.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* Details & Payload Inspector Modal */}
      <Modal
        open={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title="Audit Record Details"
        description="Who did what, field changes, and record link"
        icon={<ShieldCheck size={18} />}
        maxWidth="max-w-lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-raised)] transition-colors"
            >
              {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedLog(null)}
              className="px-4 py-1.5 rounded-lg bg-[var(--color-brand)] text-white text-xs font-semibold hover:bg-[var(--color-brand-hover)] transition-colors shadow-xs"
            >
              Close
            </button>
          </div>
        }
      >
        {selectedLog && <AuditDetailBody log={selectedLog} />}
      </Modal>
    </div>
  )
}
