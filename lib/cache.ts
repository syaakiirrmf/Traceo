import 'server-only'

import { after } from 'next/server'
import { getRedis } from '@/lib/redis'

// Cache data aplikasi di Upstash (dikongsi merentas instance/serverless).
// Fail-open: Redis tiada/down -> loader jalan seperti biasa, cuma tiada cache.

const PREFIX = 'traceo'

function ns(key: string) {
  return `${PREFIX}:${key}`
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedis()
  if (!client) return null
  try {
    return (await client.get<T>(ns(key))) ?? null
  } catch (err) {
    console.warn('[cache] get failed:', key, err instanceof Error ? err.message : err)
    return null
  }
}

export async function cacheSet<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  const client = getRedis()
  if (!client) return
  try {
    await client.set(ns(key), value, { ex: ttlSeconds })
  } catch (err) {
    console.warn('[cache] set failed:', key, err instanceof Error ? err.message : err)
  }
}

/**
 * Tulis cache tanpa menahan render/response. Pada cache miss, corak lama
 * `await cacheGet` -> query -> `await cacheSet` menambah satu round-trip
 * Upstash pada laluan kritikal; di sini SET dijadualkan selepas response
 * melalui `after()`. Di luar skop request (cth. ujian), terus jalankan
 * tanpa await.
 */
export function cacheSetInBackground<T>(key: string, value: T, ttlSeconds: number): void {
  const task = () => cacheSet(key, value, ttlSeconds)
  try {
    after(task)
  } catch {
    void task()
  }
}

export async function cacheDelByPrefix(prefix: string): Promise<void> {
  const client = getRedis()
  if (!client) return
  const pattern = ns(`${prefix}*`)
  try {
    let cursor = '0'
    do {
      const [next, keys] = await client.scan(cursor, { match: pattern, count: 100 })
      if (keys.length > 0) await client.del(...keys)
      cursor = String(next)
    } while (cursor !== '0')
  } catch (err) {
    console.warn('[cache] scan-del failed:', prefix, err instanceof Error ? err.message : err)
  }
}
