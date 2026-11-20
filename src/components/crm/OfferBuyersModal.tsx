'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Modal, Spinner } from 'react-bootstrap'

type Match = {
  customer: { id: string; adSoyad: string; telefon: string; whatsappOptOut: boolean; advisor: string | null }
  talepId: string
  need: string
  score: number
  reasons: string[]
}

const waLink = (phone: string) => {
  const digits = phone.replace(/\D/g, '')
  const intl = digits.length === 10 ? `90${digits}` : digits.length === 11 && digits.startsWith('0') ? `9${digits}` : digits
  return intl.length >= 11 ? `https://wa.me/${intl}` : null
}

/** Customers whose request fits a property someone offered us — the "is there a buyer?" check. */
export default function OfferBuyersModal({ offerId, title, onHide }: { offerId: string | null; title: string; onHide: () => void }) {
  const [state, setState] = useState<{ loading: boolean; error: string; matches: Match[]; total: number; otherOffices: number }>({
    loading: false,
    error: '',
    matches: [],
    total: 0,
    otherOffices: 0,
  })
  useEffect(() => {
    if (!offerId) return
    const controller = new AbortController()
    setState((s) => ({ ...s, loading: true, error: '' }))
    fetch(`/api/crm/property-offers/${encodeURIComponent(offerId)}/matches`, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error || 'Eşleşmeler yüklenemedi')
        setState({ loading: false, error: '', matches: d.matches, total: d.total, otherOffices: d.otherOffices })
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setState((s) => ({ ...s, loading: false, error: e.message }))
      })
    return () => controller.abort()
  }, [offerId])

  return (
    <Modal show={!!offerId} onHide={onHide} size="lg" centered scrollable>
      <Modal.Header closeButton>
        <Modal.Title className="fs-5">Bu mülkü arayan müşteriler · {title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {state.loading ? (
          <div className="text-center py-4">
            <Spinner size="sm" className="me-2" /> Talepler taranıyor…
          </div>
        ) : state.error ? (
          <Alert variant="danger">{state.error}</Alert>
        ) : state.matches.length === 0 ? (
          <p className="text-muted mb-0">
            Şu an bu mülke uyan aktif bir müşteri talebi yok.
            {state.otherOffices > 0 && ` Diğer ofislerde ${state.otherOffices} uyan talep var (Ağdaki Talepler).`}
          </p>
        ) : (
          <>
            <p className="small text-muted">
              {state.total} müşteri uyuyor{state.total > state.matches.length ? `, en iyi ${state.matches.length} tanesi gösteriliyor` : ''}.
              {state.otherOffices > 0 && ` Diğer ofislerde ${state.otherOffices} uyan talep daha var.`}
            </p>
            <div className="list-group">
              {state.matches.map((m) => {
                const wa = !m.customer.whatsappOptOut && m.customer.telefon ? waLink(m.customer.telefon) : null
                return (
                  <div key={`${m.customer.id}-${m.talepId}`} className="list-group-item">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <Link href={`/customers/details?id=${m.customer.id}`} className="fw-semibold text-dark" target="_blank">
                          {m.customer.adSoyad}
                        </Link>
                        <div className="small text-muted">
                          {m.customer.telefon}
                          {m.customer.advisor ? ` · Danışman: ${m.customer.advisor}` : ''}
                        </div>
                        <div className="small mt-1">{m.need}</div>
                        {m.reasons.length > 0 && <div className="small text-success">Uyan: {m.reasons.join(', ')}</div>}
                      </div>
                      <div className="text-end">
                        <Badge bg={m.score >= 80 ? 'success' : 'warning'}>%{Math.round(m.score)}</Badge>
                        <div className="d-flex gap-1 mt-2">
                          {m.customer.telefon && (
                            <a className="btn btn-sm btn-light" href={`tel:${m.customer.telefon.replace(/\s/g, '')}`}>
                              Ara
                            </a>
                          )}
                          {wa && (
                            <a className="btn btn-sm btn-soft-success" href={wa} target="_blank" rel="noopener noreferrer">
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </Modal.Body>
    </Modal>
  )
}
