import { numberToTurkishWords } from './tr-number-words'

/** Work in kurus; any division remainder belongs to the last installment. */
export function installmentPlan(total: string, count: string) {
  const n = Number(count),
    cents = Math.round(Number(total) * 100)
  if (!/^\d+(\.\d{1,2})?$/.test(total) || !Number.isSafeInteger(cents) || cents <= 0 || !Number.isInteger(n) || n < 1 || n > 120 || cents < n)
    return null
  const regular = Math.floor(cents / n)
  return { total: cents / 100, count: n, regular: regular / 100, last: (cents - regular * (n - 1)) / 100 }
}
export function syncNoteAmounts(answers: Record<string, string>, key: string, value: string): Record<string, string> {
  const next = { ...answers, [key]: value }
  if (!['total', 'monthly', 'months'].includes(key)) return next
  const source = key === 'total' ? 'total' : key === 'monthly' ? 'monthly' : answers.amountSource || 'monthly'
  next.amountSource = source
  const count = Number(next.months)
  if (source === 'monthly') {
    const cents = Math.round(Number(next.monthly) * 100)
    next.total =
      /^\d+(\.\d{1,2})?$/.test(next.monthly || '') &&
      Number.isSafeInteger(cents * count) &&
      Number.isInteger(count) &&
      count >= 1 &&
      count <= 120 &&
      cents > 0
        ? ((cents * count) / 100).toFixed(2)
        : ''
  }
  const plan = installmentPlan(next.total || '', next.months)
  if (source === 'total') next.monthly = plan ? plan.regular.toFixed(2) : ''
  next.amountWords = plan
    ? `${numberToTurkishWords(Math.floor(plan.total))} Türk lirası${Math.round(plan.total * 100) % 100 ? ` ${numberToTurkishWords(Math.round(plan.total * 100) % 100)} kuruş` : ''}`
    : ''
  return next
}
