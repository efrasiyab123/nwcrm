export type CustomerFollowUpState = {
  dueAt?: string
  closedAt?: string
  note?: string
  reviewedAt?: string
}

export function customerFollowUpStatus(activityAt: string, state: CustomerFollowUpState, now = new Date()) {
  // A new customer interaction starts a fresh follow-up, including after closure.
  const hasNewActivity = !!state.reviewedAt && Date.parse(activityAt) > Date.parse(state.reviewedAt)
  const effective = hasNewActivity ? {} : state
  const dueAt = effective.dueAt || new Date(Date.parse(activityAt) + 48 * 60 * 60 * 1000).toISOString()
  return {
    dueAt,
    status: effective.closedAt ? ('closed' as const) : Date.parse(dueAt) <= now.getTime() ? ('due' as const) : ('upcoming' as const),
    note: state.note || '',
    closedAt: effective.closedAt || null,
  }
}

export function followUpScope(actor: { id: string; role: string }) {
  return ['admin', 'superadmin', 'manager'].includes(actor.role.toLowerCase()) ? {} : { advisorId: actor.id }
}
