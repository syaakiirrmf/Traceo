/**
 * Tutup-tab = logout (tab-registry).
 *
 * Setiap tab dashboard menjana ID unik (sessionStorage — unik setiap tab,
 * kekal merentas refresh) dan heartbeat ke server setiap 10s. Server simpan
 * set tab hidup dalam Redis:
 * - `traceo:tabs:<authId>` (SET tabId)
 * - `traceo:tabseen:<authId>:<tabId>` (timestamp ms, EX 45s)
 * - `traceo:tabclosed:<authId>` (timestamp tutup-terakhir, EX 30 hari)
 *
 * Bila tab ditutup, `pagehide` hantar beacon unregister + catat masa tutup.
 * Bila ZERO tab hidup melebihi grace 20s, proxy anggap sesi tamat dan
 * padam cookie (local signOut). Grace 20s membezakan refresh (~1-2s gap,
 * dibenarkan) dari tutup sebenar ( (>20s, dimatikan).
 *
 * Fail ini sengaja tanpa dependency (edge-safe) — diimport dari proxy.ts.
 */

/** Heartbeat client setiap 10s */
export const TAB_HEARTBEAT_MS = 10 * 1000
/** Tab dianggap mati jika tiada heartbeat melebihi 30s */
export const TAB_STALE_MS = 30 * 1000
/** TTL kunci last-seen (higiene Redis) */
export const TAB_SEEN_TTL_SEC = 45
/** Grace: beza refresh vs tutup sebenar */
export const TAB_EMPTY_GRACE_MS = 20 * 1000
/** TTL rekod tutup-terakhir (bezakan login baharu vs buka-semula) */
export const TAB_CLOSED_TTL_SEC = 30 * 24 * 60 * 60

export function tabSetKey(authId: string): string {
  return `traceo:tabs:${authId}`
}

export function tabSeenKey(authId: string, tabId: string): string {
  return `traceo:tabseen:${authId}:${tabId}`
}

export function tabClosedKey(authId: string): string {
  return `traceo:tabclosed:${authId}`
}

/**
 * Semakan atomik (1 RTT): prune tab basi, pulangkan status.
 * KEYS[1] = tabs set, KEYS[2] = closed key
 * ARGV[1] = authId, ARGV[2] = nowMs, ARGV[3] = staleMs, ARGV[4] = graceMs
 * Return: 0 = ada tab hidup, 1 = dibenarkan (grace/tiada bukti),
 *         2 = sesi tamat (zero tab melebihi grace)
 */
export const TAB_CHECK_LUA = `
local members = redis.call('SMEMBERS', KEYS[1])
local live = 0
for _, m in ipairs(members) do
  local seen = redis.call('GET', 'traceo:tabseen:' .. ARGV[1] .. ':' .. m)
  if not seen or (tonumber(ARGV[2]) - tonumber(seen)) > tonumber(ARGV[3]) then
    redis.call('SREM', KEYS[1], m)
    redis.call('DEL', 'traceo:tabseen:' .. ARGV[1] .. ':' .. m)
  else
    live = live + 1
  end
end
if live > 0 then
  redis.call('DEL', KEYS[2])
  return 0
end
local closedAt = redis.call('GET', KEYS[2])
if not closedAt then
  return 1
end
if (tonumber(ARGV[2]) - tonumber(closedAt)) > tonumber(ARGV[4]) then
  redis.call('DEL', KEYS[2])
  return 2
end
return 1
`
