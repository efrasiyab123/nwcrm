export const DASHBOARD_IDS = [
  'today-count',
  'overdue-count',
  'listing-count',
  'valuation-count',
  'activity',
  'portfolio',
  'quick',
  'today',
  'overdue',
  'upcoming',
  'listings',
  'valuations',
  'customers',
  'contracts',
  'sales',
  'field',
  'earnings',
] as const
export type WidgetId = (typeof DASHBOARD_IDS)[number]
export type DashboardLayout = { order: string[]; hidden: string[]; wide: string[] }
export function normalizeDashboardLayout(value: unknown): DashboardLayout {
  const v = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const clean = (x: unknown) =>
    Array.isArray(x)
      ? [...new Set(x.filter((id): id is WidgetId => typeof id === 'string' && (DASHBOARD_IDS as readonly string[]).includes(id)))]
      : []
  const order = clean(v.order)
  const merged = [...order, ...DASHBOARD_IDS.filter((id) => !order.includes(id))]
  if (order.length) {
    const additions = ['activity', 'portfolio'].filter((id) => !order.includes(id as WidgetId))
    const rest = merged.filter((id) => !additions.includes(id))
    const anchor = Math.max(...rest.map((id, i) => (id.endsWith('-count') ? i : -1)))
    rest.splice(anchor < 0 ? rest.length : anchor + 1, 0, ...(additions as WidgetId[]))
    return { order: rest, hidden: clean(v.hidden), wide: clean(v.wide) }
  }
  return { order: merged, hidden: clean(v.hidden), wide: clean(v.wide) }
}
export function moveDashboardWidget(order: string[], from: string, to: string) {
  if (from === to || !order.includes(from) || !order.includes(to)) return order
  const next = order.filter((id) => id !== from)
  next.splice(order.indexOf(to), 0, from)
  return next
}
