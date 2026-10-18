import { redirect } from 'next/navigation'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Tanah MD (JV)' }

// Route table lama — senarai tanah kini dalam Facilities versi baharu
// (?kategori=tanah_lot). Redirect supaya butang back dan deep-link lama
// sentiasa buka versi baharu. Detail/tambah/edit/susulan/kronologi lot
// (tanah-jv/[id], tanah-jv/tambah) kekal hidup seperti biasa.
export default function TanahJVPage() {
  redirect('/dashboard/fasiliti?kategori=tanah_lot')
}
