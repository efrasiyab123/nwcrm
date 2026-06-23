'use client'

import { useEffect, useState } from 'react'
import { Button, Form, Modal, Spinner, Table } from 'react-bootstrap'

export type CustomerOption = {
  id: string
  adSoyad: string | null
  firmaAdi: string | null
  telefon?: string | null
}

function label(c: CustomerOption): string {
  return [c.firmaAdi, c.adSoyad].filter(Boolean).join(' / ') || '—'
}

type Props = {
  show: boolean
  onHide: () => void
  onSelect: (customer: CustomerOption) => void
  title?: string
}

export default function CustomerPickerModal({ show, onHide, onSelect, title = 'Müşteri Seç' }: Props) {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<CustomerOption[]>([])

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 350)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    if (!show) return
    setLoading(true)
    const params = new URLSearchParams()
    if (debounced.trim()) params.set('q', debounced.trim())
    fetch(`/api/customers?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setResults(Array.isArray(d) ? d : []))
      .catch(() => setResults([]))
      .finally(() => setLoading(false))
  }, [show, debounced])

  useEffect(() => {
    if (!show) setQuery('')
  }, [show])

  return (
    <Modal show={show} onHide={onHide} size="lg" centered scrollable>
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form.Control
          type="search"
          autoFocus
          placeholder="Ad, firma, telefon veya e-posta ile ara..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mb-3"
        />
        {loading && <div className="text-center py-3"><Spinner size="sm" /> <span className="ms-2 text-muted">Aranıyor...</span></div>}
        {!loading && results.length === 0 && (
          <p className="text-muted text-center py-3 mb-0">
            {debounced.trim() ? 'Sonuç bulunamadı.' : 'Aramak için yazmaya başlayın.'}
          </p>
        )}
        {!loading && results.length > 0 && (
          <div className="table-responsive" style={{ maxHeight: 360 }}>
            <Table hover size="sm" className="mb-0 align-middle">
              <thead>
                <tr>
                  <th>Müşteri / Firma</th>
                  <th>Telefon</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {results.map((c) => (
                  <tr key={c.id}>
                    <td>{label(c)}</td>
                    <td className="text-muted">{c.telefon || '—'}</td>
                    <td className="text-end">
                      <Button size="sm" variant="primary" onClick={() => { onSelect(c); onHide() }}>Seç</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Modal.Body>
    </Modal>
  )
}

export function customerDisplayLabel(c: CustomerOption | null | undefined): string {
  if (!c) return '—'
  return label(c)
}
