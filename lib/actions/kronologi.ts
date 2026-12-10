'use server'

import 'server-only'

import { penerimaText } from '@/lib/dividen'
import type { DividenPenerima } from '@/types'
import { createClient } from '@/lib/supabase/server'
import { isAllowed } from '@/lib/auth/authorize'
import { mapLimit } from '@/lib/storage/cloudinary'
import { isTrustedLampiranUrl } from '@/lib/storage/limits'
import { format, parseISO } from 'date-fns'
import { enGB } from 'date-fns/locale'

const MAX_IMAGE_WIDTH = 460 // px — fits A4 width minus margins/indent

// Lazy: docx (~6.8MB) dan sharp hanya diperlukan bila dokumen dijana, bukan
// semasa Turbopack compile server action.
type Docx = typeof import('docx')
let docxPromise: Promise<Docx> | null = null
function getDocx(): Promise<Docx> {
  docxPromise ??= import('docx')
  return docxPromise
}

function fmtDate(d: string) {
  try {
    return format(parseISO(d), 'dd MMMM yyyy', { locale: enGB })
  } catch {
    return d
  }
}

function fmtCurrency(n: number) {
  return new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(n)
}

const KATEGORI: Record<string, string> = {
  jv_syarikat: 'Corporate JV',
  jv_tanah: 'Land JV',
  pinjaman_individu: 'Individual Loan',
}
const STATUS: Record<string, string> = {
  aktif: 'Active',
  tertunggak: 'Overdue',
  tindakan_guaman: 'Legal Action',
  selesai: 'Completed',
}

async function imageParagraph(docx: Docx, url: string): Promise<import('docx').Paragraph | null> {
  // Hanya fetch dari Cloudinary — elak SSRF melalui url_fail yang dimasukkan terus.
  if (!isTrustedLampiranUrl(url)) return null
  const { Paragraph, ImageRun, AlignmentType } = docx
  const { default: sharp } = await import('sharp')
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
    if (!res.ok) return null
    const buffer = Buffer.from(await res.arrayBuffer())

    const meta = await sharp(buffer).metadata()
    const { width = 1, height = 1 } = meta

    const scale = Math.min(1, MAX_IMAGE_WIDTH / width)
    const w = Math.round(width * scale)
    const h = Math.round(height * scale)

    const isJpeg = meta.format === 'jpeg'
    const isPng = meta.format === 'png'
    const isGif = meta.format === 'gif'

    const data =
      isJpeg || isPng || isGif ? buffer : await sharp(buffer).resize(w, h).png().toBuffer()

    const type: 'jpg' | 'png' | 'gif' = isJpeg ? 'jpg' : isPng ? 'png' : isGif ? 'gif' : 'png'

    return new Paragraph({
      children: [new ImageRun({ type, data, transformation: { width: w, height: h } })],
      indent: { left: 360 },
      spacing: { after: 120 },
      alignment: AlignmentType.CENTER,
    })
  } catch (err) {
    console.error('[Kronologi Image Error]', err)
    return null
  }
}

export async function generateKronologiDocx(fasilitiId: string): Promise<Buffer> {
  const docx = await getDocx()
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    Table,
    TableRow,
    TableCell,
    HeadingLevel,
    AlignmentType,
    WidthType,
  } = docx

  const supabase = await createClient()

  // Defense-in-depth: jangan bergantung 100% pada caller route.
  const { data: claimsData } = await supabase.auth.getClaims()
  const authUserId = claimsData?.claims?.sub
  if (!authUserId) throw new Error('Not logged in')
  const { data: peminta } = await supabase
    .from('users')
    .select('id, peranan, status')
    .eq('auth_id', authUserId)
    .single()
  if (!peminta || peminta.status === 'tidak_aktif') throw new Error('Access denied')
  if (!(await isAllowed(peminta, 'jana_kronologi'))) throw new Error('Access denied')
  if (peminta.peranan === 'pegawai_susulan') {
    const { data: assignment } = await supabase
      .from('fasiliti_pegawai')
      .select('fasiliti_id')
      .eq('fasiliti_id', fasilitiId)
      .eq('user_id', peminta.id)
      .maybeSingle()
    if (!assignment) throw new Error('Access denied')
  }

  const [{ data: fasiliti }, { data: susulan }, { data: belanjaRows }] = await Promise.all([
    supabase.from('fasiliti').select('*').eq('id', fasilitiId).single(),
    // Kronologi rasmi hanya sertakan rekod yang bukan-ditolak
    // (diluluskan + menunggu). Rekod ditolak kekal dalam timeline
    // untuk audit tetapi tidak dicetak dalam dokumen rasmi.
    supabase
      .from('susulan')
      .select('*, dicatat_oleh_user:users(nama), lampiran(*)')
      .eq('fasiliti_id', fasilitiId)
      .neq('status_kelulusan', 'ditolak')
      .order('tarikh_susulan', { ascending: true }),
    // Ringkasan belanja projek untuk rekod rasmi (keluar/bayar/baki).
    supabase
      .from('perbelanjaan')
      .select('jumlah_keluar, jumlah_bayar')
      .eq('fasiliti_id', fasilitiId),
  ])

  if (!fasiliti) throw new Error('Facility not found')

  const belanjaKeluar = (belanjaRows ?? []).reduce((s, b) => s + (Number(b.jumlah_keluar) || 0), 0)
  const belanjaBayar = (belanjaRows ?? []).reduce((s, b) => s + (Number(b.jumlah_bayar) || 0), 0)

  const today = format(new Date(), 'dd/MM/yyyy')

  const titlePara = new Paragraph({
    children: [new TextRun({ text: 'FOLLOW-UP CHRONOLOGY', bold: true, size: 28, font: 'Arial' })],
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
  })

  const subtitlePara = new Paragraph({
    children: [
      new TextRun({
        text: `${fasiliti.kod_rujukan} — ${fasiliti.nama_peminjam}`,
        size: 24,
        font: 'Arial',
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
  })

  const makeInfoRow = (label: string, value: string) =>
    new TableRow({
      children: [
        new TableCell({
          children: [
            new Paragraph({
              children: [new TextRun({ text: label, bold: true, size: 20, font: 'Arial' })],
            }),
          ],
          width: { size: 35, type: WidthType.PERCENTAGE },
        }),
        new TableCell({
          children: [
            new Paragraph({ children: [new TextRun({ text: value, size: 20, font: 'Arial' })] }),
          ],
          width: { size: 65, type: WidthType.PERCENTAGE },
        }),
      ],
    })

  const isJV1 = fasiliti.kategori === 'jv_syarikat'
  const isJV2 = fasiliti.kategori === 'jv_tanah'
  const isJV3 = fasiliti.kategori === 'pinjaman_individu'

  const infoTable = new Table({
    rows: [
      makeInfoRow('Reference Code', fasiliti.kod_rujukan),
      makeInfoRow('Capital Funder', fasiliti.pembiaya_modal),
      makeInfoRow(isJV2 ? 'Contractor Name' : 'Borrower Name', fasiliti.nama_peminjam),
      makeInfoRow('Category', KATEGORI[fasiliti.kategori] ?? fasiliti.kategori),
      makeInfoRow('Status', STATUS[fasiliti.status_fasiliti] ?? fasiliti.status_fasiliti),
      makeInfoRow('Start Date', fmtDate(fasiliti.tarikh_mula)),
      ...(fasiliti.tarikh_tamat ? [makeInfoRow('End Date', fmtDate(fasiliti.tarikh_tamat))] : []),
      // ─── Capital Financing Info ────────────────────────────────────────────────
      makeInfoRow('Total Capital Financing (RM) — A', fmtCurrency(fasiliti.jumlah_pembiayaan)),
      // JV1/JV3: structured monthly + period total
      ...((isJV1 || isJV3) && (fasiliti.dividen_bulanan ?? 0) > 0
        ? [
            makeInfoRow(
              isJV1 ? 'Dividend per Month (RM)' : 'Profit Sharing per Month (RM)',
              fmtCurrency(fasiliti.dividen_bulanan)
            ),
          ]
        : []),
      ...((isJV1 || isJV3) && (fasiliti.tempoh_dividen_bulan ?? 0) > 0
        ? [makeInfoRow('Period', `${fasiliti.tempoh_dividen_bulan} months`)]
        : []),
      ...((isJV1 || isJV3) && (fasiliti.jumlah_dividen_tempoh ?? 0) > 0
        ? [
            makeInfoRow(
              fasiliti.tempoh_dividen_bulan
                ? `Total for ${fasiliti.tempoh_dividen_bulan} Months (RM)`
                : 'Total for Period (RM)',
              fmtCurrency(fasiliti.jumlah_dividen_tempoh)
            ),
          ]
        : []),
      ...((isJV1 || isJV3) ? (fasiliti.penerima_dividen ?? []).map((p: DividenPenerima, index: number) => makeInfoRow(`Recipient ${index + 1}`, penerimaText(p))) : []),
      // JV1/JV3: legacy free-text notes
      ...(isJV1 && fasiliti.kadar_dividen
        ? [makeInfoRow('Dividend Notes', fasiliti.kadar_dividen)]
        : []),
      ...(isJV3 && fasiliti.kadar_dividen
        ? [makeInfoRow('Profit Sharing Notes', fasiliti.kadar_dividen)]
        : []),
      // JV2: numeric B
      ...(isJV2 && fasiliti.perkongsian_keuntungan > 0
        ? [makeInfoRow('Profit Sharing (RM) — B', fmtCurrency(fasiliti.perkongsian_keuntungan))]
        : []),
      // JV3: Bayaran Tambahan as B
      ...(isJV3 && fasiliti.bayaran_tambahan > 0
        ? [makeInfoRow('Additional Payment (RM) - record only', fmtCurrency(fasiliti.bayaran_tambahan))]
        : []),
      // ─── Arrears & Payment Info ───────────────────────────────────────────────
      ...(isJV1 && fasiliti.tunggakan_dividen > 0
        ? [makeInfoRow('Recorded Dividend Arrears (RM)', fmtCurrency(fasiliti.tunggakan_dividen))]
        : []),
      ...(isJV1 && fasiliti.caj_lewat > 0
        ? [makeInfoRow('Late Charge (RM) — C', fmtCurrency(fasiliti.caj_lewat))]
        : []),
      ...(isJV1 && fasiliti.bayaran_tambahan > 0
        ? [makeInfoRow('Additional Payment (RM) — D', fmtCurrency(fasiliti.bayaran_tambahan))]
        : []),
      ...(isJV2 && fasiliti.tunggakan_dividen > 0
        ? [makeInfoRow('Profit Sharing Arrears (RM) — C', fmtCurrency(fasiliti.tunggakan_dividen))]
        : []),
      ...(isJV2 && fasiliti.bayaran_tambahan > 0
        ? [makeInfoRow('Additional Payment (RM) — D', fmtCurrency(fasiliti.bayaran_tambahan))]
        : []),
      ...(isJV2 && fasiliti.tahun_projek
        ? [makeInfoRow('Project Year', String(fasiliti.tahun_projek))]
        : []),
      makeInfoRow('Paid Payment (RM)', fmtCurrency(Number(fasiliti.jumlah_bayaran) || 0)),
      makeInfoRow(
        'Outstanding Balance (RM) — A + B - Paid Payment',
        fmtCurrency(fasiliti.jumlah_tunggakan_semasa)
      ),
      // ─── Perbelanjaan projek (ringkasan untuk rekod rasmi) ────────────
      ...((belanjaRows ?? []).length > 0
        ? [
            makeInfoRow('Project Expenses Out (RM)', fmtCurrency(belanjaKeluar)),
            makeInfoRow('JV Paid Back (RM)', fmtCurrency(belanjaBayar)),
            makeInfoRow('Balance to Claim from JV (RM)', fmtCurrency(belanjaKeluar - belanjaBayar)),
          ]
        : []),
      // ─── Waived by MD (rekod sahaja) ────────────────────────────────────
      ...((fasiliti.jumlah_waive_md ?? 0) > 0
        ? [
            makeInfoRow('Waived by MD (RM)', fmtCurrency(fasiliti.jumlah_waive_md)),
            ...(fasiliti.sebab_waive_md
              ? [makeInfoRow('Waiver Reason', fasiliti.sebab_waive_md)]
              : []),
          ]
        : []),
      // ─── Collateral / Hartanah ────────────────────────────────────────────
      ...(fasiliti.ringkasan_cagaran
        ? [
            makeInfoRow(
              isJV2 ? 'Type / Location (Property)' : 'Type / Location / Collateral Asset Value',
              fasiliti.ringkasan_cagaran
            ),
          ]
        : []),
      ...(fasiliti.nilai_cagaran
        ? [makeInfoRow('Estimated Value (RM)', fmtCurrency(fasiliti.nilai_cagaran))]
        : []),
      ...(fasiliti.penama_aset ? [makeInfoRow('Asset Nominee', fasiliti.penama_aset)] : []),
      ...(fasiliti.status_pindahmilik
        ? [makeInfoRow('Transfer / Asset Sale Status', fasiliti.status_pindahmilik)]
        : []),
      ...(isJV2 && fasiliti.harga_jualan
        ? [makeInfoRow('Sale Price / Type', fasiliti.harga_jualan)]
        : []),
    ],
    width: { size: 100, type: WidthType.PERCENTAGE },
  })

  const kronologiHeader = new Paragraph({
    children: [new TextRun({ text: 'FOLLOW-UP CHRONOLOGY', bold: true, size: 22, font: 'Arial' })],
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
  })

  const susulanRows: import('docx').Paragraph[] = []
  for (let i = 0; i < (susulan ?? []).length; i++) {
    const s = susulan![i]
    susulanRows.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `${i + 1}.  ${fmtDate(s.tarikh_susulan)}`,
            bold: true,
            size: 20,
            font: 'Arial',
          }),
        ],
        spacing: { before: 200, after: 80 },
      }),
      new Paragraph({
        children: [new TextRun({ text: s.catatan, size: 20, font: 'Arial' })],
        indent: { left: 360 },
        spacing: { after: 80 },
      })
    )

    const lampiran = (
      s as { lampiran?: Array<{ url_fail: string; jenis_fail: string; nama_asal: string }> }
    ).lampiran
    // Muat turun imej selari (concurrency 4) — bukan sequential seperti sebelum ini.
    const imej = (lampiran ?? []).filter((l) => l.jenis_fail === 'imej')
    const dokumen = (lampiran ?? []).filter((l) => l.jenis_fail !== 'imej')
    const paras = await mapLimit(imej, 4, (l) => imageParagraph(docx, l.url_fail))
    for (const img of paras) {
      if (img) susulanRows.push(img)
    }
    for (const l of dokumen) {
      susulanRows.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Attachment: ${l.nama_asal}`,
              italics: true,
              size: 18,
              color: '666666',
              font: 'Arial',
            }),
          ],
          indent: { left: 360 },
          spacing: { after: 120 },
        })
      )
    }

    susulanRows.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Recorded by: ${s.dicatat_oleh_user?.nama ?? '—'}`,
            italics: true,
            size: 18,
            color: '666666',
            font: 'Arial',
          }),
        ],
        indent: { left: 360 },
        spacing: { after: 200 },
      })
    )
  }

  if ((susulan ?? []).length === 0) {
    susulanRows.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'No follow-up records.', italics: true, size: 20, font: 'Arial' }),
        ],
      })
    )
  }

  const footerPara = new Paragraph({
    children: [
      new TextRun({ text: `Generated on: ${today}`, size: 18, color: '999999', font: 'Arial' }),
    ],
    alignment: AlignmentType.RIGHT,
    spacing: { before: 400 },
  })

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [titlePara, subtitlePara, infoTable, kronologiHeader, ...susulanRows, footerPara],
      },
    ],
  })

  return await Packer.toBuffer(doc)
}
