'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Button, Card, CardBody, Col, Form, Modal, Nav, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { talepSummary } from '@/lib/talep-summary'

type Need = Record<'islemTipi' | 'kategori' | 'sehir' | 'ilce' | 'mahalle' | 'butceMin' | 'butceMax' | 'paraBirimi' | 'odaMin' | 'minM2' | 'maxM2' | 'aciliyet', string>
type Demand = { ref: string; talepId: string; office: string; need: Need; takas: boolean; updatedAt: string; share: string | null }
type Share = {
  id: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  note: string
  createdAt: string
  office: string
  need: string
  requestedBy?: string
  customer?: { id: string; adSoyad: string }
  customerId?: string | null
}

const STATUS: Record<string, [string, string]> = { PENDING: ['Onay bekliyor', 'warning'], APPROVED: ['Paylaşıldı', 'success'], REJECTED: ['Reddedildi', 'secondary'] }
const date = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'İşlem tamamlanamadı')
  return d
}

export default function NetworkDemandsView() {
  const [tab, setTab] = useState<'demands' | 'shares'>('demands')
  const [filters, setFilters] = useState({ sehir: '', islemTipi: '', kategori: '' })
  const [demands, setDemands] = useState<Demand[]>([])
  const [total, setTotal] = useState(0)
  const [shares, setShares] = useState<{ incoming: Share[]; outgoing: Share[] }>({ incoming: [], outgoing: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState<Demand | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams(Object.entries(filters).filter(([, v]) => v))
      const [d, s] = await Promise.all([fetch(`/api/crm/network-demands?${p}`, { cache: 'no-store' }), fetch('/api/crm/office-shares', { cache: 'no-store' })])
      const dj = await d.json()
      const sj = await s.json()
      if (!d.ok) throw new Error(dj.error || 'Talepler yüklenemedi')
      setDemands(dj.items)
      setTotal(dj.total)
      if (s.ok) setShares(sj)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yüklenemedi')
    } finally {
      setLoading(false)
    }
  }, [filters])
  useEffect(() => {
    const timer = setTimeout(() => void load(), 250)
    return () => clearTimeout(timer)
  }, [load])

  async function ask() {
    if (!asking) return
    setBusy(true)
    try {
      await send('/api/crm/network-demands', 'POST', { ref: asking.ref, talepId: asking.talepId, note })
      toast.success(`${asking.office} ofisine paylaşım isteği gönderildi`)
      setAsking(null)
      setNote('')
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gönderilemedi')
    } finally {
      setBusy(false)
    }
  }

  async function decide(share: Share, decision: 'APPROVED' | 'REJECTED') {
    try {
      await send(`/api/crm/office-shares/${share.id}`, 'PATCH', { decision })
      toast.success(decision === 'APPROVED' ? 'Müşteri paylaşıldı' : share.status === 'APPROVED' ? 'Paylaşım geri alındı' : 'İstek reddedildi')
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Güncellenemedi')
    }
  }

  const pendingIncoming = shares.incoming.filter((s) => s.status === 'PENDING').length

  return (
    <>
      <Alert variant="info" className="small">
        Diğer ofislerin müşterilerinin ne aradığını görürsünüz; ad ve telefon gizlidir. Uygun ilanınız varsa paylaşım isteyin. Sahibi olan ofis onaylarsa müşteri sizin listenizde de görünür.
      </Alert>
      <Nav variant="tabs" className="mb-3" activeKey={tab} onSelect={(k) => setTab((k as 'demands' | 'shares') || 'demands')}>
        <Nav.Item>
          <Nav.Link eventKey="demands">Ağdaki talepler ({total})</Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey="shares">
            Paylaşım istekleri {pendingIncoming > 0 && <Badge bg="danger">{pendingIncoming}</Badge>}
          </Nav.Link>
        </Nav.Item>
      </Nav>
      {error && <Alert variant="danger">{error}</Alert>}

      {tab === 'demands' && (
        <Card className="border-0 shadow-sm">
          <CardBody>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <Form.Control aria-label="Şehir veya ilçe" placeholder="Şehir / ilçe" value={filters.sehir} onChange={(e) => setFilters({ ...filters, sehir: e.target.value })} />
              </Col>
              <Col md={4}>
                <Form.Select aria-label="İşlem tipi" value={filters.islemTipi} onChange={(e) => setFilters({ ...filters, islemTipi: e.target.value })}>
                  <option value="">Tüm işlemler</option>
                  {['Satılık', 'Kiralık', 'Günlük Kiralık', 'Devren'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Select aria-label="Kategori" value={filters.kategori} onChange={(e) => setFilters({ ...filters, kategori: e.target.value })}>
                  <option value="">Tüm kategoriler</option>
                  {['Konut', 'Ticari', 'Arsa'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Form.Select>
              </Col>
            </Row>
            {loading ? (
              <p role="status">Yükleniyor…</p>
            ) : !demands.length ? (
              <p className="text-muted text-center py-4 mb-0">Diğer ofislerde bu filtreye uyan aktif talep yok.</p>
            ) : (
              <Table responsive hover size="sm" className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Ne arıyor</th>
                    <th>Ofis</th>
                    <th>Güncelleme</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {demands.map((d) => (
                    <tr key={`${d.ref}-${d.talepId}`}>
                      <td>
                        {talepSummary(d.need) || 'Kriter girilmemiş'}
                        {d.takas && (
                          <Badge bg="warning" text="dark" className="ms-2">
                            Takaslı
                          </Badge>
                        )}
                        {d.need.aciliyet && d.need.aciliyet !== 'normal' && (
                          <Badge bg="danger" className="ms-1">
                            {d.need.aciliyet}
                          </Badge>
                        )}
                      </td>
                      <td className="small">{d.office}</td>
                      <td className="small text-muted">{date(d.updatedAt)}</td>
                      <td className="text-end">
                        {d.share ? (
                          <Badge bg={STATUS[d.share][1]}>{STATUS[d.share][0]}</Badge>
                        ) : (
                          <Button size="sm" variant="outline-primary" onClick={() => setAsking(d)}>
                            Paylaşım iste
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'shares' && (
        <Row className="g-3">
          <Col lg={6}>
            <Card className="border-0 shadow-sm h-100">
              <CardBody>
                <h5>Bize gelen istekler</h5>
                {!shares.incoming.length ? (
                  <p className="text-muted small mb-0">Müşterileriniz için gelen paylaşım isteği yok.</p>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {shares.incoming.map((s) => (
                      <li key={s.id} className="border-bottom py-2">
                        <div className="d-flex justify-content-between gap-2">
                          <div>
                            <strong>{s.office}</strong> · {s.requestedBy} istiyor:{' '}
                            {s.customer && <Link href={`/customers/details?id=${s.customer.id}`}>{s.customer.adSoyad}</Link>}
                            {s.need && <div className="small text-muted">{s.need}</div>}
                            <div className="small">“{s.note}”</div>
                          </div>
                          <Badge bg={STATUS[s.status][1]} className="align-self-start">
                            {STATUS[s.status][0]}
                          </Badge>
                        </div>
                        <div className="d-flex gap-2 mt-2">
                          {s.status !== 'APPROVED' && (
                            <Button size="sm" variant="success" onClick={() => decide(s, 'APPROVED')}>
                              Paylaş
                            </Button>
                          )}
                          {s.status === 'PENDING' && (
                            <Button size="sm" variant="outline-secondary" onClick={() => decide(s, 'REJECTED')}>
                              Reddet
                            </Button>
                          )}
                          {s.status === 'APPROVED' && (
                            <Button size="sm" variant="outline-danger" onClick={() => decide(s, 'REJECTED')}>
                              Paylaşımı geri al
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </Col>
          <Col lg={6}>
            <Card className="border-0 shadow-sm h-100">
              <CardBody>
                <h5>Bizim isteklerimiz</h5>
                {!shares.outgoing.length ? (
                  <p className="text-muted small mb-0">Henüz paylaşım istemediniz.</p>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {shares.outgoing.map((s) => (
                      <li key={s.id} className="border-bottom py-2 d-flex justify-content-between gap-2">
                        <div>
                          <strong>{s.office}</strong> · {s.need || 'talep'}
                          <div className="small text-muted">
                            {date(s.createdAt)} · “{s.note}”
                          </div>
                          {s.customerId && (
                            <Link href={`/customers/details?id=${s.customerId}`} className="small">
                              Müşteriyi aç
                            </Link>
                          )}
                        </div>
                        <Badge bg={STATUS[s.status][1]} className="align-self-start">
                          {STATUS[s.status][0]}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </Col>
        </Row>
      )}

      <Modal show={!!asking} onHide={() => !busy && setAsking(null)} centered>
        <Modal.Header closeButton={!busy}>
          <Modal.Title>Paylaşım iste</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {asking && (
            <>
              <p className="mb-2">
                <strong>{asking.office}</strong> ofisinin müşterisi: {talepSummary(asking.need)}
              </p>
              <Form.Group controlId="share-note">
                <Form.Label>Neden istiyorsunuz?</Form.Label>
                <Form.Control as="textarea" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Selçuklu'da tam bu bütçede 3+1 portföyümüz var" autoFocus />
              </Form.Group>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={busy} onClick={() => setAsking(null)}>
            Vazgeç
          </Button>
          <Button disabled={busy || !note.trim()} onClick={ask}>
            {busy ? 'Gönderiliyor…' : 'İsteği gönder'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
