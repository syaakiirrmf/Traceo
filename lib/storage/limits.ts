// Had lampiran — modul selamat-client (tiada server-only).
// Diimport oleh komponen client (preview) dan lib/storage/cloudinary (server).

export const MAX_FILES_PER_SUSULAN = 10
export const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10MB setiap fail
export const MAX_TOTAL_BYTES = 50 * 1024 * 1024 // 50MB total setiap susulan

export const LAMPIRAN_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,application/pdf,.doc,.docx'

// Lampiran sah hanya dari Cloudinary (uploadFile). DB menguatkuasakan perkara
// sama untuk rekod baharu (migration 039); semakan ini melindungi rekod lama
// dan sebarang URL yang dimasukkan terus melalui API.
export function isTrustedLampiranUrl(url: string | null | undefined): url is string {
  if (!url) return false
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname === 'res.cloudinary.com'
  } catch {
    return false
  }
}

/** href selamat untuk pautan lampiran (undefined = tidak boleh diklik). */
export function safeLampiranHref(url: string | null | undefined): string | undefined {
  return isTrustedLampiranUrl(url) ? url : undefined
}
