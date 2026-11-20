'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

export type ExistingCustomer = { id: string; adSoyad: string; telefon: string; email: string; isOwner: boolean; talepCount: number }
type Match = ({ visible: true } & ExistingCustomer) | { visible: false }

/**
 * Warns as soon as a typed phone number already belongs to a customer, so the same person is not
 * registered twice (e.g. once as buyer, once as owner). Shows nothing until ten digits are typed.
 */
export default function DuplicatePhoneHint({
  phone,
  exceptId,
  onUseExisting,
  useLabel = 'Bu kaydı kullan',
}: {
  phone: string
  exceptId?: string | null
  onUseExisting?: (customer: ExistingCustomer) => void
  useLabel?: string
}) {
  const [match, setMatch] = useState<Match | null>(null)
  const digits = phone.replace(/\D/g, '')
  useEffect(() => {
    setMatch(null)
    if (digits.length < 10) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ phone })
      if (exceptId) qs.set('exceptId', exceptId)
      fetch(`/api/customers/phone-check?${qs}`, { cache: 'no-store', signal: controller.signal })
        .then((r) => (r.ok ? r.json() : { match: null }))
        .then((d) => setMatch(d.match ?? null))
        .catch(() => {})
    }, 400)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits, exceptId])

  if (!match) return null
  if (!match.visible)
    return (
      <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small">
        Bu numara başka bir ofiste kayıtlı bir müşteriye ait. Aynı kişiyi tekrar eklemek yerine &quot;Ağdaki Talepler&quot; üzerinden paylaşım isteyin.
      </div>
    )
  const details = [match.isOwner ? 'mal sahibi' : '', match.talepCount ? `${match.talepCount} talep` : ''].filter(Boolean).join(', ')
  return (
    <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small">
      <div>
        Bu numara zaten kayıtlı: <strong>{match.adSoyad}</strong>
        {details ? ` (${details})` : ''}. Yeni kayıt yerine mevcut karta talep veya mülk ekleyin.
      </div>
      <div className="d-flex flex-wrap gap-2 mt-2">
        {onUseExisting && (
          <button type="button" className="btn btn-sm btn-warning" onClick={() => onUseExisting(match)}>
            {useLabel}
          </button>
        )}
        <Link href={`/customers/details?id=${match.id}`} className="btn btn-sm btn-light" target="_blank">
          Müşteri kartını aç
        </Link>
      </div>
    </div>
  )
}
