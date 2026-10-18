/**
 * Lineage + validasi untuk setiap nilai di dashboard.
 *
 * Setiap metrik boleh diklik → modal tunjuk:
 *  1. Formula — macam mana angka dikira
 *  2. Sumber — table + column + tapisan tab aktif
 *  3. Breakdown — 5 penyumbang terbesar (boleh drill-down)
 *  4. Kualiti data — amaran jika ada rekod meragukan (null/negatif/
 *     selesai-berbaki/overdue-RM0/dll), atau lencana "disahkan" jika bersih.
 *
 * Fail ini client-safe (pure functions, tiada import server).
 */

import { effectiveArrears } from '@/lib/arrears'

export interface LineageFasiliti {
  id: string
  kod_rujukan: string
  kategori: string
  nama_peminjam: string
  pembiaya_modal: string
  jumlah_pembiayaan: number
  jumlah_tunggakan_semasa: number
  status_fasiliti: string
  dicipta_pada?: string
  dikemaskini_pada?: string | null
}

export interface LineageTanah {
  id: string
  no_lot: string
  tempat?: string | null
  bandar_mukim?: string | null
  daerah?: string | null
  negeri?: string | null
  anggaran_nilaian: number | null
  luas_meter_persegi?: number | null
  dikemaskini_pada?: string | null
  dicipta_pada?: string
}

export interface MetricWarning {
  level: 'ok' | 'warn' | 'error'
  message: string
  count?: number
}

export interface MetricBreakdownRow {
  label: string
  sub?: string
  amount?: string
  href?: string
}

export interface MetricInsight {
  key: string
  title: string
  value: string
  formula: string
  source: string
  filter: string
  recordCount: number
  lastUpdated?: string
  breakdown: MetricBreakdownRow[]
  breakdownLabel: string
  warnings: MetricWarning[]
  valid: boolean
  drillHref?: string
  drillLabel?: string
}

export interface LineageContext {
  fasilitiList: LineageFasiliti[]
  tanahList: LineageTanah[]
  /** Label tab aktif, cth. "All" / "Company JV" */
  activeTypeLabel?: string
  usersCount?: number
  auditCount?: number
  monthlyTrend?: Array<{ label: string; count: number; pembiayaan: number; tunggakan: number }>
  topFinanciers?: Array<{ nama: string; count: number; pembiayaan: number; tunggakan: number }>
}

const KNOWN_STATUS = new Set(['aktif', 'tertunggak', 'tindakan_guaman', 'selesai'])
const KNOWN_KATEGORI = new Set(['jv_syarikat', 'jv_tanah', 'pinjaman_individu'])

export function formatRM0(val: number): string {
  return new Intl.NumberFormat('ms-MY', {
    style: 'currency',
    currency: 'MYR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val)
}

function latestUpdate(fasiliti: LineageFasiliti[], tanah: LineageTanah[]): string | undefined {
  let latest = 0
  for (const f of [...fasiliti, ...tanah]) {
    const raw = f.dikemaskini_pada || (f as LineageFasiliti).dicipta_pada
    if (!raw) continue
    const t = new Date(raw).getTime()
    if (!Number.isNaN(t) && t > latest) latest = t
  }
  if (!latest) return undefined
  return new Date(latest).toLocaleString('ms-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export interface QualityReport {
  warnings: MetricWarning[]
  valid: boolean
  /** Ringkasan amaran global (semua table) */
  global: MetricWarning[]
}

/** Semak kualiti data merentas senarai yang sedang ditapis (ikut tab aktif). */
export function checkDataQuality(
  fasiliti: LineageFasiliti[],
  tanah: LineageTanah[]
): QualityReport {
  const warnings: MetricWarning[] = []

  const selesaiBerbaki = fasiliti.filter(
    (f) => f.status_fasiliti === 'selesai' && Number(f.jumlah_tunggakan_semasa) > 0
  )
  if (selesaiBerbaki.length > 0) {
    warnings.push({
      level: 'warn',
      message: `${selesaiBerbaki.length} rekod "selesai" masih ada tunggakan dalam DB — dikecualikan dari jumlah (selesai = cleared). Perlu migrasi 024 / semak.`,
      count: selesaiBerbaki.length,
    })
  }

  const zeroFinancing = fasiliti.filter((f) => !(Number(f.jumlah_pembiayaan) > 0))
  if (zeroFinancing.length > 0) {
    warnings.push({
      level: 'warn',
      message: `${zeroFinancing.length} fasiliti dengan jumlah pembiayaan RM0/kosong — tidak menyumbang kepada total. Semak data kemasukan.`,
      count: zeroFinancing.length,
    })
  }

  const negative = fasiliti.filter(
    (f) => Number(f.jumlah_pembiayaan) < 0 || Number(f.jumlah_tunggakan_semasa) < 0
  )
  if (negative.length > 0) {
    warnings.push({
      level: 'error',
      message: `${negative.length} rekod ada nilai NEGATIF (pembiayaan/tunggakan). Ini tidak sepatutnya berlaku — semak segera.`,
      count: negative.length,
    })
  }

  const noFinancier = fasiliti.filter((f) => !(f.pembiaya_modal || '').trim())
  if (noFinancier.length > 0) {
    warnings.push({
      level: 'warn',
      message: `${noFinancier.length} fasiliti tanpa pembiaya modal (Not Specified) — angka masih dikira, tapi pecahan Top Financiers tidak tepat.`,
      count: noFinancier.length,
    })
  }

  const overdueZero = fasiliti.filter(
    (f) =>
      (f.status_fasiliti === 'tertunggak' || f.status_fasiliti === 'tindakan_guaman') &&
      effectiveArrears(f) === 0
  )
  if (overdueZero.length > 0) {
    warnings.push({
      level: 'warn',
      message: `${overdueZero.length} akaun berstatus overdue/guaman tapi tunggakan RM0 — status mungkin belum dikemaskini.`,
      count: overdueZero.length,
    })
  }

  const aktifBerbaki = fasiliti.filter(
    (f) => f.status_fasiliti === 'aktif' && effectiveArrears(f) > 0
  )
  if (aktifBerbaki.length > 0) {
    warnings.push({
      level: 'warn',
      message: `${aktifBerbaki.length} akaun "aktif" ada tunggakan semasa — pertimbang tukar ke tertunggak.`,
      count: aktifBerbaki.length,
    })
  }

  const unknownStatus = fasiliti.filter((f) => !KNOWN_STATUS.has(f.status_fasiliti))
  if (unknownStatus.length > 0) {
    warnings.push({
      level: 'error',
      message: `${unknownStatus.length} rekod ada status luar senarai (bukan aktif/tertunggak/guaman/selesai) — tidak dikira dalam pecahan status.`,
      count: unknownStatus.length,
    })
  }

  const unknownKat = fasiliti.filter((f) => !KNOWN_KATEGORI.has(f.kategori))
  if (unknownKat.length > 0) {
    warnings.push({
      level: 'error',
      message: `${unknownKat.length} rekod ada kategori luar senarai — tidak muncul dalam kad JV1/JV2/JV3.`,
      count: unknownKat.length,
    })
  }

  const tanahKosong = tanah.filter((t) => !(Number(t.anggaran_nilaian) > 0))
  if (tanahKosong.length > 0) {
    warnings.push({
      level: 'warn',
      message: `${tanahKosong.length} lot tanah tanpa anggaran nilaian — tidak menyumbang kepada Land Collateral.`,
      count: tanahKosong.length,
    })
  }

  if (warnings.length === 0) {
    warnings.push({
      level: 'ok',
      message: 'Data konsisten — tiada nilai negatif, tiada status/kategori pelik, tiada baki selesai yang tertinggal.',
    })
  }

  return { warnings, valid: !warnings.some((w) => w.level === 'error'), global: warnings }
}

function topBy<T>(rows: T[], pick: (r: T) => number, n = 5): T[] {
  return [...rows].sort((a, b) => pick(b) - pick(a)).slice(0, n)
}

const DB_KAT_LABEL: Record<string, string> = {
  jv_syarikat: 'jv_syarikat',
  jv_tanah: 'jv_tanah',
  pinjaman_individu: 'pinjaman_individu',
  jv1: 'jv_syarikat',
  jv2: 'jv_tanah',
  jv3: 'pinjaman_individu',
}

const KAT_DISPLAY: Record<string, string> = {
  jv_syarikat: 'Summary JV 1 (Company)',
  jv_tanah: 'Land JV',
  pinjaman_individu: 'Personal Loan',
}

const STATUS_DISPLAY: Record<string, string> = {
  aktif: 'Active',
  tertunggak: 'Overdue',
  tindakan_guaman: 'Legal Action',
  selesai: 'Completed',
}

/**
 * Bina insight untuk satu kunci metrik. Kunci yang disokong:
 * totalPembiayaan | totalTunggakan | totalCagaran | systemUsers |
 * arrearsRatio | collectionRate | atRisk | avgFinancing |
 * activeFacilities | overdueAccounts | activeRate |
 * category:<jv1|jv2|jv3|dbKat> | status:<key> | financier:<nama> |
 * trend | trendMonth:<label> | overdueList | assigned | officerArrears | followups
 */
export function buildMetricInsight(metricKey: string, ctx: LineageContext): MetricInsight {
  const { fasilitiList: F, tanahList: T } = ctx
  const filterLabel = `Tab: ${ctx.activeTypeLabel ?? 'All'}`
  const lastUpdated = latestUpdate(F, T)
  const quality = checkDataQuality(F, T)
  const totalPembiayaan = F.reduce((s, f) => s + (Number(f.jumlah_pembiayaan) || 0), 0)
  const totalTunggakan = F.reduce((s, f) => s + effectiveArrears(f), 0)
  const totalCagaran = T.reduce((s, t) => s + (Number(t.anggaran_nilaian) || 0), 0)

  const base = {
    filter: `${filterLabel} · ${F.length} fasiliti${T.length ? ` · ${T.length} lot tanah` : ''}`,
    recordCount: F.length,
    lastUpdated,
    warnings: quality.warnings,
    valid: quality.valid,
  }

  const fasilitiHref = (params: Record<string, string>) => {
    const sp = new URLSearchParams(params)
    const q = sp.toString()
    return q ? `/dashboard/fasiliti?${q}` : '/dashboard/fasiliti'
  }

  // ── Totals ──────────────────────────────────────────────
  if (metricKey === 'totalPembiayaan') {
    const top = topBy(F, (f) => Number(f.jumlah_pembiayaan) || 0)
    return {
      ...base,
      key: metricKey,
      title: 'Total Financed Capital',
      value: formatRM0(totalPembiayaan),
      formula: 'SUM(fasiliti.jumlah_pembiayaan) merentas semua fasiliti dalam tapisan tab semasa',
      source: 'Table `fasiliti` → column `jumlah_pembiayaan`',
      breakdownLabel: 'Penyumbang terbesar (Top 5)',
      breakdown: top.map((f) => ({
        label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
        sub: KAT_DISPLAY[f.kategori] ?? f.kategori,
        amount: formatRM0(Number(f.jumlah_pembiayaan) || 0),
        href: `/dashboard/fasiliti/${f.id}`,
      })),
      warnings: quality.warnings.filter(
        (w) => w.level !== 'ok' && !w.message.includes('tunggakan RM0') && !w.message.includes('"aktif"')
      ).length
        ? quality.warnings.filter(
            (w) => w.level !== 'ok' && !w.message.includes('tunggakan RM0') && !w.message.includes('"aktif"')
          )
        : [{ level: 'ok', message: 'Tiada isu pembiayaan — semua rekod ada jumlah positif.' }],
      drillHref: fasilitiHref({}),
      drillLabel: 'View all facilities',
    }
  }

  if (metricKey === 'totalTunggakan') {
    const withArrears = F.filter((f) => effectiveArrears(f) > 0)
    const top = topBy(withArrears, (f) => effectiveArrears(f))
    const excluded = F.filter(
      (f) => f.status_fasiliti === 'selesai' && Number(f.jumlah_tunggakan_semasa) > 0
    ).reduce((s, f) => s + (Number(f.jumlah_tunggakan_semasa) || 0), 0)
    return {
      ...base,
      key: metricKey,
      title: 'Total Arrears Balance',
      value: formatRM0(totalTunggakan),
      formula:
        'SUM(effectiveArrears) — jumlah_tunggakan_semasa setiap fasiliti, KECUALI status selesai (= RM0, cleared)' +
        (excluded > 0 ? ` · ${formatRM0(excluded)} baki selesai dikecualikan` : ''),
      source: 'Table `fasiliti` → `jumlah_tunggakan_semasa` + peraturan `status selesai = cleared` (lib/arrears.ts)',
      recordCount: withArrears.length,
      breakdownLabel: `Akaun tertunggak tertinggi (Top 5 dari ${withArrears.length})`,
      breakdown: top.map((f) => ({
        label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
        sub: STATUS_DISPLAY[f.status_fasiliti] ?? f.status_fasiliti,
        amount: formatRM0(effectiveArrears(f)),
        href: `/dashboard/fasiliti/${f.id}`,
      })),
      drillHref: fasilitiHref({ status: 'tertunggak' }),
      drillLabel: 'View overdue facilities',
    }
  }

  if (metricKey === 'totalCagaran') {
    const withValue = T.filter((t) => Number(t.anggaran_nilaian) > 0)
    const top = topBy(withValue, (t) => Number(t.anggaran_nilaian) || 0)
    return {
      ...base,
      key: metricKey,
      title: 'Land Collateral Value',
      value: formatRM0(totalCagaran),
      formula: 'SUM(tanah_jv.anggaran_nilaian) merentas semua lot tanah berdaftar',
      source: 'Table `tanah_jv` → column `anggaran_nilaian` (bukan dari fasiliti)',
      recordCount: withValue.length,
      filter: `${T.length} lot tanah berdaftar`,
      breakdownLabel: `Lot bernilai tertinggi (Top 5 dari ${withValue.length})`,
      breakdown: top.map((t) => ({
        label: `Lot ${t.no_lot}${t.tempat ? ` · ${t.tempat}` : ''}`,
        sub: [t.daerah, t.negeri].filter(Boolean).join(', ') || undefined,
        amount: formatRM0(Number(t.anggaran_nilaian) || 0),
        href: `/dashboard/tanah-jv/${t.id}`,
      })),
      warnings: quality.warnings.filter(
        (w) => w.level === 'ok' || w.message.includes('lot tanah')
      ),
      drillHref: '/dashboard/fasiliti?kategori=tanah_lot',
      drillLabel: 'View all land lots',
    }
  }

  if (metricKey === 'systemUsers') {
    return {
      ...base,
      key: metricKey,
      title: 'System & Users Status',
      value: `${ctx.usersCount ?? 0} Users · ${ctx.auditCount ?? 0} audit`,
      formula: 'COUNT(users) + COUNT(log_audit) — kiraan penuh, tiada tapisan tab',
      source: 'Tables `users` dan `log_audit` (head-count sahaja)',
      recordCount: ctx.usersCount ?? 0,
      breakdownLabel: 'Pautan sistem',
      breakdown: [
        { label: `${ctx.usersCount ?? 0} pengguna berdaftar`, href: '/dashboard/users' },
        { label: `${ctx.auditCount ?? 0} rekod audit`, href: '/dashboard/audit' },
      ],
      warnings: [{ level: 'ok', message: 'Kiraan sistem — tiada semakan kualiti data portfolio.' }],
      valid: true,
      drillHref: '/dashboard/users',
      drillLabel: 'Manage users',
    }
  }

  // ── Ratio band ──────────────────────────────────────────
  if (metricKey === 'arrearsRatio' || metricKey === 'collectionRate') {
    const ratio = totalPembiayaan > 0 ? (totalTunggakan / totalPembiayaan) * 100 : 0
    const isArrears = metricKey === 'arrearsRatio'
    return {
      ...base,
      key: metricKey,
      title: isArrears ? 'Arrears Ratio' : 'Collection Rate',
      value: `${(isArrears ? ratio : 100 - ratio).toFixed(1)}%`,
      formula: isArrears
        ? `(Total Arrears ÷ Total Financing) × 100 = (${formatRM0(totalTunggakan)} ÷ ${formatRM0(totalPembiayaan)}) × 100`
        : `(1 − Total Arrears ÷ Total Financing) × 100 — bahagian sudah dikutip`,
      source: 'Terbitan dari dua total di atas (fasiliti.jumlah_pembiayaan + effectiveArrears)',
      breakdownLabel: 'Komponen kiraan',
      breakdown: [
        { label: 'Total Financing', amount: formatRM0(totalPembiayaan) },
        { label: 'Total Arrears', amount: formatRM0(totalTunggakan) },
        { label: `${F.length} fasiliti dalam tapisan` },
      ],
      drillHref: fasilitiHref({}),
      drillLabel: 'Verify facilities',
    }
  }

  if (metricKey === 'atRisk') {
    const overdue = F.filter((f) => f.status_fasiliti === 'tertunggak')
    const legal = F.filter((f) => f.status_fasiliti === 'tindakan_guaman')
    const top = topBy([...overdue, ...legal], (f) => effectiveArrears(f), 5)
    return {
      ...base,
      key: metricKey,
      title: 'At-Risk Portfolio',
      value: `${overdue.length + legal.length} akaun`,
      formula: 'COUNT(status = tertunggak) + COUNT(status = tindakan_guaman) dalam tapisan semasa',
      source: 'Table `fasiliti` → column `status_fasiliti`',
      recordCount: overdue.length + legal.length,
      breakdownLabel: 'Pecahan risiko + tertinggi',
      breakdown: [
        { label: `${overdue.length} overdue (tertunggak)`, href: fasilitiHref({ status: 'tertunggak' }) },
        { label: `${legal.length} legal action`, href: fasilitiHref({ status: 'tindakan_guaman' }) },
        ...top.slice(0, 3).map((f) => ({
          label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
          amount: formatRM0(effectiveArrears(f)),
          href: `/dashboard/fasiliti/${f.id}`,
        })),
      ],
      drillHref: fasilitiHref({ status: 'tertunggak' }),
      drillLabel: 'View at-risk accounts',
    }
  }

  if (metricKey === 'avgFinancing') {
    const avg = F.length > 0 ? totalPembiayaan / F.length : 0
    return {
      ...base,
      key: metricKey,
      title: 'Average Financing',
      value: formatRM0(avg),
      formula: `Total Financing ÷ bilangan fasiliti = ${formatRM0(totalPembiayaan)} ÷ ${F.length}`,
      source: 'Terbitan dari SUM(fasiliti.jumlah_pembiayaan) ÷ COUNT dalam tapisan',
      breakdownLabel: 'Komponen purata',
      breakdown: [
        { label: 'Total Financing', amount: formatRM0(totalPembiayaan) },
        { label: 'Bilangan fasiliti', amount: `${F.length}` },
      ],
      drillHref: fasilitiHref({}),
      drillLabel: 'View all facilities',
    }
  }

  if (metricKey === 'activeFacilities' || metricKey === 'activeRate') {
    const active = F.filter((f) => f.status_fasiliti === 'aktif')
    const pct = F.length > 0 ? Math.round((active.length / F.length) * 100) : 100
    return {
      ...base,
      key: metricKey,
      title: metricKey === 'activeRate' ? 'Active Portfolio Rate' : 'Active Facilities',
      value: metricKey === 'activeRate' ? `${pct}%` : `${active.length}`,
      formula:
        metricKey === 'activeRate'
          ? `COUNT(status = aktif) ÷ COUNT(semua) × 100 = ${active.length} ÷ ${F.length} × 100`
          : 'COUNT(fasiliti WHERE status_fasiliti = aktif) dalam tapisan semasa',
      source: 'Table `fasiliti` → column `status_fasiliti`',
      recordCount: active.length,
      breakdownLabel: 'Status keseluruhan',
      breakdown: (['aktif', 'tertunggak', 'tindakan_guaman', 'selesai'] as const).map((s) => ({
        label: `${STATUS_DISPLAY[s]}: ${F.filter((f) => f.status_fasiliti === s).length}`,
        href: fasilitiHref({ status: s }),
      })),
      drillHref: fasilitiHref({ status: 'aktif' }),
      drillLabel: 'View active facilities',
    }
  }

  if (metricKey === 'overdueAccounts' || metricKey === 'overdueList') {
    const list = F.filter(
      (f) => f.status_fasiliti === 'tertunggak' || f.status_fasiliti === 'tindakan_guaman'
    ).sort((a, b) => effectiveArrears(b) - effectiveArrears(a))
    return {
      ...base,
      key: metricKey,
      title: 'Overdue Accounts',
      value: `${list.length} akaun · ${formatRM0(list.reduce((s, f) => s + effectiveArrears(f), 0))}`,
      formula:
        'Senarai fasiliti WHERE status IN (tertunggak, tindakan_guaman), susun ikut tunggakan tertinggi — selaras dengan loceng notifikasi & badge Overdue',
      source: 'Table `fasiliti` → `status_fasiliti` + `jumlah_tunggakan_semasa`',
      recordCount: list.length,
      breakdownLabel: `Prioriti tertinggi (Top 5 dari ${list.length})`,
      breakdown: list.slice(0, 5).map((f, i) => ({
        label: `#${i + 1} ${f.kod_rujukan} · ${f.nama_peminjam}`,
        sub: STATUS_DISPLAY[f.status_fasiliti] ?? f.status_fasiliti,
        amount: formatRM0(effectiveArrears(f)),
        href: `/dashboard/fasiliti/${f.id}`,
      })),
      drillHref: fasilitiHref({ status: 'tertunggak' }),
      drillLabel: 'View all overdue',
    }
  }

  // ── Category / status / financier ───────────────────────
  if (metricKey.startsWith('category:')) {
    const raw = metricKey.split(':')[1]
    const dbKat = DB_KAT_LABEL[raw] ?? raw
    const rows = F.filter((f) => f.kategori === dbKat)
    const pembiayaan = rows.reduce((s, f) => s + (Number(f.jumlah_pembiayaan) || 0), 0)
    const tunggakan = rows.reduce((s, f) => s + effectiveArrears(f), 0)
    const top = topBy(rows, (f) => Number(f.jumlah_pembiayaan) || 0)
    return {
      ...base,
      key: metricKey,
      title: KAT_DISPLAY[dbKat] ?? dbKat,
      value: `${rows.length} akaun · ${formatRM0(pembiayaan)}`,
      formula: `Tapis kategori = ${dbKat}, kemudian SUM(jumlah_pembiayaan) + SUM(effectiveArrears) + COUNT`,
      source: `Table \`fasiliti\` → \`kategori\` = ${dbKat}`,
      recordCount: rows.length,
      filter: `Kategori: ${KAT_DISPLAY[dbKat] ?? dbKat} · ${filterLabel}`,
      breakdownLabel: `Terbesar dalam kategori (Top 5 dari ${rows.length})`,
      breakdown: [
        { label: `Financing: ${formatRM0(pembiayaan)}` },
        { label: `Arrears: ${formatRM0(tunggakan)}` },
        ...top.slice(0, 3).map((f) => ({
          label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
          amount: formatRM0(Number(f.jumlah_pembiayaan) || 0),
          href: `/dashboard/fasiliti/${f.id}`,
        })),
      ],
      drillHref: fasilitiHref({ kategori: dbKat }),
      drillLabel: 'Verify in facility list',
    }
  }

  if (metricKey.startsWith('status:')) {
    const key = metricKey.split(':')[1]
    const rows = F.filter((f) => f.status_fasiliti === key)
    return {
      ...base,
      key: metricKey,
      title: `Status: ${STATUS_DISPLAY[key] ?? key}`,
      value: `${rows.length} fasiliti`,
      formula: `COUNT(fasiliti WHERE status_fasiliti = ${key}) dalam tapisan tab semasa`,
      source: 'Table `fasiliti` → column `status_fasiliti`',
      recordCount: rows.length,
      breakdownLabel: `Sampel (5 dari ${rows.length})`,
      breakdown: rows.slice(0, 5).map((f) => ({
        label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
        amount: formatRM0(Number(f.jumlah_pembiayaan) || 0),
        href: `/dashboard/fasiliti/${f.id}`,
      })),
      drillHref: fasilitiHref({ status: key }),
      drillLabel: 'View filtered list',
    }
  }

  if (metricKey.startsWith('financier:')) {
    const nama = metricKey.slice('financier:'.length)
    // 'Not Specified' ialah label himpunan untuk pembiaya_modal kosong.
    const rows =
      nama === 'Not Specified'
        ? F.filter((f) => !(f.pembiaya_modal || '').trim())
        : F.filter((f) => (f.pembiaya_modal || '').trim() === nama)
    const pembiayaan = rows.reduce((s, f) => s + (Number(f.jumlah_pembiayaan) || 0), 0)
    const tunggakan = rows.reduce((s, f) => s + effectiveArrears(f), 0)
    return {
      ...base,
      key: metricKey,
      title: `Financier: ${nama}`,
      value: `${formatRM0(pembiayaan)} · ${rows.length} fasiliti`,
      formula: `SUM(jumlah_pembiayaan) WHERE pembiaya_modal exact-match "${nama}" (bukan substring — varian nama dikira asing)`,
      source: 'Table `fasiliti` → column `pembiaya_modal` (exact match)',
      recordCount: rows.length,
      breakdownLabel: `Kemudahan di bawah pembiaya ini (5 dari ${rows.length})`,
      breakdown: [
        { label: `Arrears di bawah pembiaya ini: ${formatRM0(tunggakan)}` },
        ...rows.slice(0, 5).map((f) => ({
          label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
          amount: formatRM0(Number(f.jumlah_pembiayaan) || 0),
          href: `/dashboard/fasiliti/${f.id}`,
        })),
      ],
      warnings: quality.warnings.filter((w) => w.level === 'ok'),
      ...(nama === 'Not Specified'
        ? {}
        : {
            drillHref: `/dashboard/fasiliti?financier=${encodeURIComponent(nama)}`,
            drillLabel: 'View exact-match breakdown',
          }),
    }
  }

  // ── Trend ───────────────────────────────────────────────
  if (metricKey === 'trend' || metricKey.startsWith('trendMonth:')) {
    const trend = ctx.monthlyTrend ?? []
    const monthLabel = metricKey.startsWith('trendMonth:') ? metricKey.slice('trendMonth:'.length) : null
    const point = monthLabel ? trend.find((t) => t.label === monthLabel) : null
    if (point) {
      return {
        ...base,
        key: metricKey,
        title: `Trend: ${point.label}`,
        value: `${point.count} baharu · ${formatRM0(point.pembiayaan)}`,
        formula: `Fasiliti WHERE dicipta_pada dalam bulan ${point.label}: COUNT + SUM(jumlah_pembiayaan) + SUM(effectiveArrears hari ini untuk batch tersebut)`,
        source: 'Table `fasiliti` → `dicipta_pada` (bulan pendaftaran) + tunggakan SEMASA batch itu',
        recordCount: point.count,
        breakdownLabel: 'Bulan ini',
        breakdown: [
          { label: `${point.count} fasiliti didaftar` },
          { label: 'Pembiayaan baharu', amount: formatRM0(point.pembiayaan) },
          { label: 'Dari batch ini yang tertunggak hari ini', amount: formatRM0(point.tunggakan) },
        ],
        warnings: [{ level: 'ok', message: 'Trend ikut bulan daftar (dicipta_pada), bukan bulan bayar — merah = baki batch tersebut yang masih tertunggak hari ini.' }],
        valid: true,
      }
    }
    const totalNew = trend.reduce((s, t) => s + t.count, 0)
    return {
      ...base,
      key: 'trend',
      title: 'New Financing by Month (12 bulan)',
      value: `${totalNew} baharu dalam 12 bulan`,
      formula:
        'Setiap fasiliti dimasuk ke bucket YYYY-MM ikut dicipta_pada (12 bulan ke belakang): COUNT + SUM(pembiayaan) + SUM(tunggakan semasa batch itu). Klik mana-mana titik untuk pecahan bulan.',
      source: 'Table `fasiliti` → `dicipta_pada` + `jumlah_pembiayaan` + effectiveArrears',
      recordCount: totalNew,
      breakdownLabel: '5 bulan terkini',
      breakdown: trend.slice(-5).reverse().map((t) => ({
        label: `${t.label}: ${t.count} baharu`,
        amount: formatRM0(t.pembiayaan),
      })),
    }
  }

  // ── Officer ─────────────────────────────────────────────
  if (metricKey === 'assigned' || metricKey === 'officerArrears' || metricKey === 'followups') {
    const withArrears = F.filter((f) => effectiveArrears(f) > 0)
    if (metricKey === 'followups') {
      return {
        ...base,
        key: metricKey,
        title: 'Follow-ups Logged',
        value: `${base.recordCount} rekod`,
        formula: 'COUNT(susulan WHERE dicatat_oleh = anda) — 6 terkini dipapar di workspace',
        source: 'Table `susulan` → `dicatat_oleh`, ditapis ikut tab jenis semasa',
        breakdownLabel: 'Skop',
        breakdown: [{ label: `${F.length} fasiliti kelihatan dalam tab semasa` }],
        warnings: [{ level: 'ok', message: 'Rekod susulan anda sendiri — kelulusan (menunggu/diluluskan/ditolak) dipapar pada setiap entri.' }],
        valid: true,
        drillHref: '/dashboard/fasiliti',
        drillLabel: 'View facilities',
      }
    }
    return {
      ...base,
      key: metricKey,
      title: metricKey === 'assigned' ? 'Assigned Facilities' : 'Arrears Under Supervision',
      value: metricKey === 'assigned' ? `${F.length} fasiliti` : formatRM0(totalTunggakan),
      formula:
        'JOIN fasiliti_pegawai (user_id = anda) → fasiliti dalam tapisan tab; tunggakan = SUM(effectiveArrears) assignment anda',
      source: 'Tables `fasiliti_pegawai` + `fasiliti`',
      breakdownLabel: `Assignment tertunggak (Top 5 dari ${withArrears.length})`,
      breakdown: withArrears.slice(0, 5).map((f) => ({
        label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
        amount: formatRM0(effectiveArrears(f)),
        href: `/dashboard/fasiliti/${f.id}`,
      })),
      drillHref: '/dashboard/fasiliti',
      drillLabel: 'View assigned facilities',
    }
  }

  // Fallback
  return {
    ...base,
    key: metricKey,
    title: metricKey,
    value: `${F.length} rekod`,
    formula: 'Agregat dari senarai fasiliti dalam tapisan tab semasa',
    source: 'Table `fasiliti`',
    breakdownLabel: 'Sampel',
    breakdown: F.slice(0, 5).map((f) => ({
      label: `${f.kod_rujukan} · ${f.nama_peminjam}`,
      href: `/dashboard/fasiliti/${f.id}`,
    })),
    drillHref: fasilitiHref({}),
    drillLabel: 'View facilities',
  }
}
