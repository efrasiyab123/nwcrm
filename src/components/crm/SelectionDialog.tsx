'use client'

import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Form, InputGroup, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { waNumber } from './PropertyMatches'

type Listing = { id: string; title: string; district?: string | null; city?: string | null; price?: number | null; currency?: string; image?: string | null; score?: number }

const price = (l: Listing) => (l.price == null ? '' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: l.currency || 'TRY', maximumFractionDigits: 0 }).format(l.price))

/**
 * Pick up to 10 listings (best matches preselected) and send the customer a 7-day link
 * where they like, reject or ask for a viewing. Responses come back to the sales workspace.
 */
export default function SelectionDialog({ customerId, customerName, phone, onClose, onSaved }: { customerId: string; customerName: string; phone: string; onClose: () => void; onSaved: () => void }) {
  const [suggested, setSuggested] = useState<Listing[] | null>(null)
  const [picked, setPicked] = useState<Listing[]>([])
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Listing[]>([])
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/customers/${customerId}/uygun-ilanlar`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: Listing[] }) => {
        setSuggested(d.items)
        setPicked(d.items.slice(0, 5))
      })
      .catch(() => setSuggested([]))
  }, [customerId])

  useEffect(() => {
    if (!q.trim()) return setFound([])
    const controller = new AbortController()
    const t = setTimeout(() => {
      fetch(`/api/crm/meeting-options?type=property&ag=1&q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then(setFound)
        .catch(() => {})
    }, 250)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [q])

  const toggle = (l: Listing) => setPicked((p) => (p.some((x) => x.id === l.id) ? p.filter((x) => x.id !== l.id) : p.length >= 10 ? p : [...p, l]))

  async function create() {
    if (!picked.length) return setError('En az bir ilan seçin.')
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/crm/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SHARE', customerId, propertyIds: picked.map((p) => p.id) }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Seçki oluşturulamadı')
      setLink(`${window.location.origin}${d.url}`)
      await fetch(`/api/customers/${customerId}/notlar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `Seçki hazırlandı (${picked.length} ilan): ${picked.map((p) => p.title).join(', ')}` }),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Seçki oluşturulamadı')
    } finally {
      setBusy(false)
    }
  }

  const message = () => `Merhaba ${customerName.split(' ')[0]}, sizin için seçtiğimiz ${picked.length} ilanı bu bağlantıdan inceleyebilirsiniz. Beğendiklerinizi işaretlerseniz hemen randevu ayarlayalım: ${link}`

  return (
    <Modal show onHide={() => !busy && (link ? onSaved() : onClose())} size="lg" centered scrollable backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Seçki gönder · {customerName}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        {link ? (
          <>
            <Alert variant="success">Seçki hazır. Bağlantı 7 gün geçerli; müşteri beğenip reddedebilir ve randevu isteyebilir. Yanıtlar satış merkezinde görünür.</Alert>
            <InputGroup className="mb-3">
              <Form.Control readOnly value={link} aria-label="Seçki bağlantısı" />
              <Button variant="outline-secondary" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Bağlantı kopyalandı'))}>
                Kopyala
              </Button>
            </InputGroup>
            <Button variant="success" href={`https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(message())}`} target="_blank" rel="noopener">
              <IconifyIcon icon="ri:whatsapp-line" className="me-1" /> WhatsApp ile gönder
            </Button>
          </>
        ) : (
          <>
            <h6>Önerilen ilanlar</h6>
            {suggested === null ? (
              <p role="status">Taleplere uygun ilanlar aranıyor…</p>
            ) : !suggested.length ? (
              <p className="small text-muted">Taleplere uyan ilan bulunamadı; aşağıdan arayarak ekleyin.</p>
            ) : (
              <div className="list-group mb-3">
                {suggested.map((l) => (
                  <label key={l.id} className="list-group-item d-flex gap-2 align-items-center">
                    <Form.Check checked={picked.some((p) => p.id === l.id)} onChange={() => toggle(l)} aria-label={`${l.title} seç`} />
                    {l.image ? <img src={l.image} alt="" width={44} height={44} className="rounded" style={{ objectFit: 'cover' }} /> : null}
                    <span className="flex-grow-1 small">
                      <span className="fw-medium d-block">{l.title}</span>
                      {[l.district, l.city].filter(Boolean).join(', ')} {price(l) && `· ${price(l)}`}
                    </span>
                    {l.score != null && <Badge bg={l.score >= 80 ? 'success' : 'info'}>%{l.score}</Badge>}
                  </label>
                ))}
              </div>
            )}
            <Form.Control placeholder="Başka ilan ara ve ekle" value={q} onChange={(e) => setQ(e.target.value)} aria-label="İlan ara" />
            <div className="list-group mt-1">
              {found
                .filter((f) => !picked.some((p) => p.id === f.id))
                .slice(0, 6)
                .map((f) => (
                  <button key={f.id} type="button" className="list-group-item list-group-item-action py-1 small" onClick={() => toggle(f)}>
                    + {f.title}
                  </button>
                ))}
            </div>
            <p className="small text-muted mt-3 mb-0">{picked.length}/10 ilan seçili. Müşteri yalnızca ilan bilgisi ve fotoğrafları görür; iç notlar ve malik bilgisi gösterilmez.</p>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        {link ? (
          <Button onClick={onSaved}>Tamam</Button>
        ) : (
          <>
            <Button variant="outline-secondary" disabled={busy} onClick={onClose}>
              Vazgeç
            </Button>
            <Button disabled={busy || !picked.length} onClick={create}>
              {busy ? 'Hazırlanıyor…' : `Seçki bağlantısı oluştur (${picked.length})`}
            </Button>
          </>
        )}
      </Modal.Footer>
    </Modal>
  )
}
