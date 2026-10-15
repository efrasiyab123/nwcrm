// In-memory throttling for sign-in and registration. The app runs as a single
// container, so process memory is shared by all requests; a restart clears it.
type Bucket = { failures: number; windowStart: number; lockedUntil: number }

export const LOGIN_WINDOW_MS = 15 * 60_000
export const LOGIN_LOCK_MS = 15 * 60_000
export const LOGIN_MAX_FAILURES_PER_EMAIL = 5
export const LOGIN_MAX_FAILURES_PER_IP = 20
export const REGISTER_MAX_PER_IP = 5
export const REGISTER_WINDOW_MS = 60 * 60_000

// Kept on globalThis so dev-mode module reloads do not reset the counters.
const store = globalThis as typeof globalThis & {
  authLoginBuckets?: Map<string, Bucket>
  authRegisterBuckets?: Map<string, { count: number; windowStart: number }>
}
const loginBuckets = (store.authLoginBuckets ??= new Map())
const registerBuckets = (store.authRegisterBuckets ??= new Map())

type HeaderSource = { get(name: string): string | null } | Record<string, string | string[] | undefined> | undefined

function header(headers: HeaderSource, name: string): string | null {
  if (!headers) return null
  if (typeof (headers as { get?: unknown }).get === 'function') return (headers as { get(n: string): string | null }).get(name)
  const value = (headers as Record<string, string | string[] | undefined>)[name]
  return Array.isArray(value) ? value[0] ?? null : value ?? null
}

export function clientIp(headers: HeaderSource): string {
  const forwarded = header(headers, 'x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown'
  return header(headers, 'x-real-ip') || 'unknown'
}

function prune(now: number) {
  if (loginBuckets.size < 5000) return
  for (const [key, bucket] of loginBuckets)
    if (bucket.lockedUntil < now && now - bucket.windowStart > LOGIN_WINDOW_MS) loginBuckets.delete(key)
}

function current(key: string, now: number): Bucket {
  const bucket = loginBuckets.get(key)
  if (!bucket || (bucket.lockedUntil < now && now - bucket.windowStart > LOGIN_WINDOW_MS)) {
    const fresh = { failures: 0, windowStart: now, lockedUntil: 0 }
    loginBuckets.set(key, fresh)
    return fresh
  }
  return bucket
}

/** Minutes the caller must wait before trying again, or 0 when an attempt is allowed. */
export function loginLockMinutes(email: string, ip: string, now = Date.now()): number {
  const until = Math.max(current(`e:${email}`, now).lockedUntil, current(`i:${ip}`, now).lockedUntil)
  return until > now ? Math.ceil((until - now) / 60_000) : 0
}

export function recordLoginFailure(email: string, ip: string, now = Date.now()) {
  prune(now)
  for (const [key, max] of [[`e:${email}`, LOGIN_MAX_FAILURES_PER_EMAIL], [`i:${ip}`, LOGIN_MAX_FAILURES_PER_IP]] as const) {
    const bucket = current(key, now)
    bucket.failures += 1
    if (bucket.failures >= max) bucket.lockedUntil = now + LOGIN_LOCK_MS
  }
}

export function recordLoginSuccess(email: string) {
  loginBuckets.delete(`e:${email}`)
}

/** Returns false when this IP has used up its registration allowance. */
export function allowRegistration(ip: string, now = Date.now()): boolean {
  const bucket = registerBuckets.get(ip)
  if (!bucket || now - bucket.windowStart > REGISTER_WINDOW_MS) {
    if (registerBuckets.size > 5000) registerBuckets.clear()
    registerBuckets.set(ip, { count: 1, windowStart: now })
    return true
  }
  bucket.count += 1
  return bucket.count <= REGISTER_MAX_PER_IP
}

export function resetAuthRateLimits() {
  loginBuckets.clear()
  registerBuckets.clear()
}
