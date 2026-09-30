export const DEFAULT_LOGIN_DESTINATION = '/dashboards/analytics'

// Only internal pages are valid post-login destinations; never loop into auth.
export function loginDestination(value?: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return DEFAULT_LOGIN_DESTINATION
  try {
    const url = new URL(value, 'https://crm.invalid')
    const pathname = decodeURIComponent(url.pathname)
    if (url.origin !== 'https://crm.invalid' || /[\\\u0000-\u0020]/.test(pathname) || pathname.startsWith('//') || /^\/(auth|api)(\/|$)/i.test(pathname)) return DEFAULT_LOGIN_DESTINATION
    return url.pathname + url.search + url.hash
  } catch { return DEFAULT_LOGIN_DESTINATION }
}
