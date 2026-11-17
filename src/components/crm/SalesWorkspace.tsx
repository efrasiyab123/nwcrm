'use client'
import { useCallback, useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, Form, Modal, Nav, Dropdown, Table } from 'react-bootstrap'
import Link from 'next/link'
import { DEAL_STAGES } from '@/lib/crm-workflow'
import IntegrationsPanel from './IntegrationsPanel'
import WorkflowSettings from './WorkflowSettings'
import MemberPicker from './MemberPicker'
import CustomerFollowUps from './CustomerFollowUps'

type Deal = {
  id: string
  customerId: string
  propertyId: string
  advisorId: string
  stage: keyof typeof DEAL_STAGES
  nextAction: string
  nextActionAt: string | null
  lostReason: string
  currency: string
  agreedPrice: string | null
  commissionTotal: string | null
  advisorShare: string | null
  companyShare: string | null
  paidToAdvisor: string
  closedById: string | null
  closedAt: string | null
  updatedAt: string
  customer: { id: string; adSoyad: string }
  property: { id: string; title: string }
  offers: { id: string; side: string; amount: string; note: string; createdAt: string }[]
  events: { id: string; action: string; actorId: string; createdAt: string }[]
  payments: { id: string; amount: string; reference: string; paidAt: string }[]
}
type Data = {
  selections: {
    id: string
    customerId: string
    propertyIds: string[]
    responses: Record<string, { response: string; note: string; at: string }>
    expiresAt: string
    revokedAt: string | null
  }[]
  activity: { id: string; action: string; entityId: string; payload: Record<string, string> | null; createdAt: string }[]
  deals: Deal[]
  users: { id: string; firstName: string | null; lastName: string | null; email: string }[]
  properties: {
    id: string
    title: string
    uploadedById: string | null
    portfolioAdvisorId: string | null
    status: string
    currency: string
    createdAt: string
  }[]
  customers: { id: string; adSoyad: string; kaynak: string | null; advisorId: string | null }[]
  tasks: {
    id: string
    title: string
    dueDate?: string
    status: string
    customerId?: string
    propertyId?: string
    assigneeUserIds?: string[]
    assigneeUserId?: string
  }[]
  offered: { id: string; title: string }[]
  meetings: { id: string; customerId: string; occurredAt: string }[]
  canManage: boolean
  canPay: boolean
  actorId: string
}
const format = (v: unknown, currency = 'TRY') =>
  `${Number(v || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
const localDate = (v?: string | null) => (v ? new Date(v).toLocaleString('tr-TR') : '—')
export default function SalesWorkspace({ propertyId, customerId, compact = false }: { propertyId?: string; customerId?: string; compact?: boolean }) {
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(''),
    [success, setSuccess] = useState(''),
    [busy, setBusy] = useState(false)
  const [tab, setTab] = useState(compact ? 'portfolio' : 'today'),
    [query, setQuery] = useState(''),
    [advisor, setAdvisor] = useState('')
  const [dialog, setDialog] = useState(''),
    [selected, setSelected] = useState<Deal | null>(null),
    [form, setForm] = useState<Record<string, string>>({}),
    [shareIds, setShareIds] = useState<string[]>([])
  const load = useCallback(async () => {
    const params = new URLSearchParams()
    if (propertyId) params.set('propertyId', propertyId)
    if (customerId) params.set('customerId', customerId)
    const r = await fetch(`/api/crm/workspace?${params}`, { cache: 'no-store' })
    const d = await r.json()
    if (!r.ok) throw new Error(d.error)
    setData(d)
  }, [propertyId, customerId])
  useEffect(() => {
    load().catch((e) => setError(e.message))
  }, [load])
  const name = (id?: string | null) => {
    const u = data?.users.find((u) => u.id === id)
    return u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : 'Kaydedilmemiş'
  }
  const open = (action: string, deal?: Deal) => {
    setError('')
    setSelected(deal || null)
    setDialog(action)
    setForm({
      customerId: customerId || deal?.customerId || '',
      propertyId: propertyId || deal?.propertyId || '',
      advisorId: data?.actorId || '',
      closedById: deal?.advisorId || data?.actorId || '',
      stage: deal?.stage || 'NEW',
      nextAction: deal?.nextAction || '',
      nextActionAt: deal?.nextActionAt
        ? new Date(new Date(deal.nextActionAt).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
        : '',
      side: 'BUYER',
    })
    setShareIds(propertyId ? [propertyId] : [])
  }
  async function submit(extra: Record<string, unknown> = {}) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const r = await fetch('/api/crm/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, action: dialog, id: selected?.id, updatedAt: selected?.updatedAt, propertyIds: shareIds, ...extra }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      if (d.url) setSuccess(`${window.location.origin}${d.url}`)
      else setSuccess(d.propertyId ? 'Mülk portföy taslağına aktarıldı.' : 'İşlem kaydedildi.')
      setDialog('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem tamamlanamadı')
    } finally {
      setBusy(false)
    }
  }
  const field = (key: string, label: string, type = 'text', required = true) => (
    <Form.Group controlId={`sales-${propertyId || customerId || 'main'}-${key}`} className="mb-3">
      <Form.Label>{label}</Form.Label>
      <Form.Control
        type={type}
        required={required}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? '0.01' : undefined}
        value={form[key] || ''}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </Form.Group>
  )
  const pickCustomer = (
    <Form.Group controlId={`sales-${propertyId || customerId || 'main'}-customer`} className="mb-3">
      <Form.Label>Müşteri</Form.Label>
      <Form.Select required value={form.customerId || ''} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
        <option value="">Müşteri seçin</option>
        {data?.customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.adSoyad}
          </option>
        ))}
      </Form.Select>
    </Form.Group>
  )
  const pickProperty = (
    <Form.Group controlId={`sales-${propertyId || customerId || 'main'}-property`} className="mb-3">
      <Form.Label>Mülk</Form.Label>
      <Form.Select required value={form.propertyId || ''} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
        <option value="">Mülk seçin</option>
        {data?.properties
          .filter((p) => p.status !== 'Sold')
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
      </Form.Select>
    </Form.Group>
  )
  const deals = (data?.deals || []).filter(
    (d) =>
      (!advisor || d.advisorId === advisor) &&
      `${d.customer.adSoyad} ${d.property.title}`.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')),
  )
  const pending = (data?.tasks || [])
    .filter((t) => !['DONE', 'ARCHIVED'].includes(t.status))
    .sort((a, b) => (a.dueDate || 'z').localeCompare(b.dueDate || 'z'))
  const title: Record<string, string> = {
    CREATE: 'Yeni satış fırsatı',
    UPDATE: 'Fırsatı güncelle',
    OFFER: 'Teklif / karşı teklif',
    CLOSE: 'Satışı ve komisyonu kaydet',
    PAYMENT: 'Yapılan danışman ödemesini kaydet',
    FOLLOW_UP: 'Takip görevi oluştur',
    SHARE: 'Müşteriye özel mülk seçkisi',
    ASSIGN_PROPERTY: 'Portföy sorumlusunu değiştir',
    DETAIL: 'Fırsat geçmişi',
  }
  return (
    <Card className="mb-4 crm-sales-workspace">
      <Card.Body>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div>
            <h4>{compact ? 'Portföy, satış ve komisyon' : 'Satış merkezi'}</h4>
            <p className="text-muted mb-0">Müşteri takibi, portföy sorumluluğu ve kazanç paylaşımı</p>
          </div>
          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-secondary" onClick={() => load().catch((e) => setError(e.message))}>
              Yenile
            </Button>
            <Button size="sm" onClick={() => open('CREATE')}>
              Yeni fırsat
            </Button>
          </div>
        </div>
        {error && !dialog && <Alert variant="danger">{error}</Alert>}
        {success && (
          <Alert variant="success">
            {success.startsWith('http') ? (
              <>
                <a href={success} target="_blank" rel="noreferrer">
                  Müşteriye özel seçkiyi aç
                </a>
                <Form.Control className="mt-2" readOnly value={success} aria-label="Paylaşım bağlantısı" />
                <small>Bağlantı 7 gün geçerlidir. Bağlantıyı bilen kişi bu seçkiyi görebilir.</small>
              </>
            ) : (
              success
            )}
          </Alert>
        )}
        {propertyId && data && (
          <QuickSale
            property={data.properties.find((p) => p.id === propertyId)}
            customers={data.customers}
            users={data.users}
            canManage={data.canManage}
            actorId={data.actorId}
            onCreateDeal={() => open('CREATE')}
            onSold={() => load().catch((e) => setError(e.message))}
          />
        )}
        {!data ? (
          <p role="status">Yükleniyor…</p>
        ) : (
          <>
            {!compact && (
              <div className="crm-sales-overview mb-4">
                {[
                  ['today', 'Bekleyen iş', pending.length, 'Günlük işlerini sıraya koy'],
                  ['pipeline', 'Açık fırsat', data.deals.filter((d) => !['WON', 'LOST'].includes(d.stage)).length, 'Görüşmeden satışa ilerle'],
                  ['portfolio', 'Portföy', data.properties.length, 'Mülk ve sorumluları gör'],
                  ['reports', 'Tamamlanan satış', data.deals.filter((d) => d.stage === 'WON').length, 'Sonuçlarını incele'],
                ].map(([key, label, value, hint]) => (
                  <button type="button" key={key} className="crm-sales-metric" onClick={() => setTab(String(key))}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <small>{hint}</small>
                  </button>
                ))}
              </div>
            )}
            <Nav variant="pills" className="gap-1 mb-4 crm-sales-tabs" activeKey={tab} onSelect={(key) => setTab(key || 'today')}>
              {[
                ['today', 'Bugün'],
                ['pipeline', 'Satış panosu'],
                ['portfolio', 'Portföy ve komisyon'],
                ['reports', 'Raporlar'],
              ].map(([key, label]) => (
                <Nav.Item key={key}>
                  <Nav.Link eventKey={key}>{label}</Nav.Link>
                </Nav.Item>
              ))}
              <Dropdown as={Nav.Item} className="ms-sm-auto">
                <Dropdown.Toggle variant="outline-secondary" className={['activity', 'integrations', 'settings'].includes(tab) ? 'active' : ''}>
                  {({ activity: 'Müşteri geçmişi', integrations: 'Bağlantılar', settings: 'Takip kuralları' } as Record<string, string>)[tab] ||
                    'Diğer işlemler'}
                </Dropdown.Toggle>
                <Dropdown.Menu>
                  <Dropdown.Item onClick={() => setTab('activity')}>Müşteri geçmişi</Dropdown.Item>
                  <Dropdown.Item onClick={() => setTab('integrations')}>Bağlantılar</Dropdown.Item>
                  {data.canManage && <Dropdown.Item onClick={() => setTab('settings')}>Takip kuralları</Dropdown.Item>}
                </Dropdown.Menu>
              </Dropdown>
            </Nav>
            {tab === 'activity' && (
              <>
                <h5>Son müşteri hareketleri</h5>
                {data.activity.map((a) => (
                  <div className="border-bottom py-2" key={a.id}>
                    <strong>{data.customers.find((c) => c.id === a.entityId)?.adSoyad || 'Müşteri kaydı'}</strong>
                    <p className="mb-1">
                      {a.action === 'INBOUND_CUSTOMER_MESSAGE'
                        ? `Gelen mesaj (${a.payload?.source || ''}): ${a.payload?.message || ''}`
                        : a.action === 'CUSTOMER_SELECTION_RESPONSE'
                          ? `Mülk seçkisi yanıtı: ${a.payload?.note || ''}`
                          : a.action.startsWith('CUSTOMER_FOLLOWUP_')
                            ? (
                                {
                                  CUSTOMER_FOLLOWUP_CLOSE: 'Müşteri takibi kapatıldı',
                                  CUSTOMER_FOLLOWUP_SNOOZE: 'Sonuç ve takip tarihi güncellendi',
                                  CUSTOMER_FOLLOWUP_REOPEN: 'Müşteri takibi yeniden açıldı',
                                } as Record<string, string>
                              )[a.action]
                            : a.action === 'CUSTOMER_PREFERENCES_UPDATED'
                              ? 'İletişim tercihleri ve belgeler güncellendi'
                              : 'Müşteri kaydı güncellendi'}
                    </p>
                    <small className="text-muted">{localDate(a.createdAt)}</small>
                  </div>
                ))}
                {!data.activity.length && <p className="text-muted">Henüz müşteri hareketi yok.</p>}
                <h5 className="mt-4">Paylaşılan seçkiler ve yanıtlar</h5>
                {data.selections.map((s) => (
                  <div className="border rounded p-3 mb-2" key={s.id}>
                    <strong>{data.customers.find((c) => c.id === s.customerId)?.adSoyad || 'Müşteri'}</strong>
                    <p className="small text-muted">
                      Son geçerlilik: {localDate(s.expiresAt)}
                      {s.revokedAt ? ' · Erişim kapatıldı' : ''}
                    </p>
                    {Object.entries(s.responses).map(([id, r]) => (
                      <p key={id}>
                        {data.properties.find((p) => p.id === id)?.title || 'Mülk'}:{' '}
                        {({ LIKE: 'Beğendi', DISLIKE: 'Uygun bulmadı', APPOINTMENT: 'Randevu istedi' } as Record<string, string>)[r.response]} ·{' '}
                        {r.note}
                      </p>
                    ))}
                    {!s.revokedAt && (
                      <Button size="sm" variant="outline-secondary" disabled={busy} onClick={() => submit({ action: 'REVOKE_SHARE', id: s.id })}>
                        Paylaşım erişimini kapat
                      </Button>
                    )}
                  </div>
                ))}
              </>
            )}
            {tab === 'integrations' && <IntegrationsPanel />}
            {tab === 'settings' && <WorkflowSettings />}
            {tab === 'today' && (
              <>
                {!propertyId && <CustomerFollowUps customerId={customerId} />}
                <hr className="my-4" />
                <div className="d-flex flex-wrap gap-2 mb-3">
                  <Button onClick={() => open('FOLLOW_UP')}>Takip görevi</Button>
                  <Button variant="outline-primary" onClick={() => open('SHARE')}>
                    Mülk seçkisi paylaş
                  </Button>
                  <Link className="btn btn-outline-secondary" href="/pages/calendar">
                    Takvimi aç
                  </Link>
                </div>
                <p>
                  <a download href="/api/tasks/calendar">
                    Takvimi indir (.ics) — Google / Outlook içine aktar
                  </a>
                </p>
                <h5>Yaklaşan ve geciken işler</h5>
                {pending.slice(0, 15).map((t) => (
                  <div key={t.id} className="d-flex justify-content-between border-bottom py-3 gap-2">
                    <div>
                      <strong>{t.title}</strong>
                      <div className="text-muted">{localDate(t.dueDate)}</div>
                    </div>
                    <div>
                      {t.dueDate && new Date(t.dueDate) < new Date() && (
                        <Badge bg="danger" className="me-2">
                          Gecikmiş
                        </Badge>
                      )}
                      <Link href="/panel/gorevler" className="btn btn-sm btn-outline-secondary">
                        Göreve git
                      </Link>
                    </div>
                  </div>
                ))}
                {!pending.length && <p className="text-muted">Bekleyen görev yok.</p>}
                <h5 className="mt-4">Portföye aktarılmaya hazır</h5>
                {data.offered.map((o) => (
                  <div key={o.id} className="d-flex justify-content-between border-bottom py-2">
                    <span>{o.title}</span>
                    <Button size="sm" disabled={busy} onClick={() => submit({ action: 'CONVERT', id: o.id })}>
                      Portföy taslağı oluştur
                    </Button>
                  </div>
                ))}
                {!data.offered.length && <p className="text-muted">Anlaşıldı durumunda, aktarılmamış mülk yok.</p>}
              </>
            )}
            {tab === 'pipeline' && (
              <>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  <Form.Control
                    aria-label="Fırsat ara"
                    placeholder="Müşteri veya mülk ara…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <Form.Select aria-label="Danışman filtresi" value={advisor} onChange={(e) => setAdvisor(e.target.value)}>
                    <option value="">Tüm danışmanlar</option>
                    {data.users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {name(u.id)}
                      </option>
                    ))}
                  </Form.Select>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    onClick={() => {
                      try {
                        localStorage.setItem(`crm-sales-filter:${data.actorId}`, JSON.stringify({ query, advisor }))
                        setSuccess('Filtre bu tarayıcıda hesabınız için kaydedildi.')
                      } catch {
                        setError('Tarayıcı filtreyi kaydedemedi.')
                      }
                    }}>
                    Filtreyi kaydet
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    onClick={() => {
                      try {
                        const saved = JSON.parse(localStorage.getItem(`crm-sales-filter:${data.actorId}`) || 'null')
                        if (!saved) {
                          setSuccess('Henüz kaydedilmiş filtre yok.')
                          return
                        }
                        setQuery(typeof saved.query === 'string' ? saved.query : '')
                        setAdvisor(data.users.some((u) => u.id === saved.advisor) ? saved.advisor : '')
                      } catch {
                        setError('Kayıtlı filtre okunamadı.')
                      }
                    }}>
                    Kayıtlı filtreyi uygula
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    onClick={() => {
                      setQuery('')
                      setAdvisor('')
                    }}>
                    Filtreyi temizle
                  </Button>
                </div>
                <div className="d-flex overflow-auto gap-3 pb-3">
                  {Object.entries(DEAL_STAGES).map(([stage, label]) => (
                    <div key={stage} className="bg-body-tertiary border rounded p-3" style={{ minWidth: 255, flex: '1 0 255px' }}>
                      <h6>
                        {label} <Badge bg="secondary">{deals.filter((d) => d.stage === stage).length}</Badge>
                      </h6>
                      {deals
                        .filter((d) => d.stage === stage)
                        .map((d) => (
                          <Card key={d.id} className="mt-3">
                            <Card.Body>
                              <strong>{d.customer.adSoyad}</strong>
                              <p className="mb-1">{d.property.title}</p>
                              <small className="text-muted">{name(d.advisorId)}</small>
                              <p className="small mt-2">
                                {d.nextAction || 'Sonraki adım belirlenmedi'}
                                <br />
                                {localDate(d.nextActionAt)}
                              </p>
                              <div className="d-flex flex-wrap gap-1">
                                <Button size="sm" variant="outline-secondary" onClick={() => open('DETAIL', d)}>
                                  Geçmiş
                                </Button>
                                {!['WON', 'LOST'].includes(stage) && (
                                  <>
                                    <Button size="sm" onClick={() => open('UPDATE', d)}>
                                      Güncelle
                                    </Button>
                                    <Button size="sm" variant="outline-primary" onClick={() => open('OFFER', d)}>
                                      Teklif
                                    </Button>
                                    {data.canManage && (
                                      <Button size="sm" variant="success" onClick={() => open('CLOSE', d)}>
                                        Satışı tamamla
                                      </Button>
                                    )}
                                  </>
                                )}
                              </div>
                            </Card.Body>
                          </Card>
                        ))}
                    </div>
                  ))}
                </div>
              </>
            )}
            {tab === 'portfolio' && (
              <>
                <div className="table-responsive">
                  <Table hover>
                    <thead>
                      <tr>
                        <th>Mülk</th>
                        <th>Yükleyen</th>
                        <th>Portföy sorumlusu</th>
                        <th>Durum</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {data.properties.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <Link href={`/property/details/${p.id}`}>{p.title}</Link>
                          </td>
                          <td>{name(p.uploadedById)}</td>
                          <td>{name(p.portfolioAdvisorId)}</td>
                          <td>{p.status === 'Sold' ? 'Satıldı' : p.status === 'Passive' ? 'Taslak / pasif' : 'Aktif'}</td>
                          <td>
                            {data.canManage && (
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={() => {
                                  open('ASSIGN_PROPERTY')
                                  setForm({ propertyId: p.id, advisorId: p.portfolioAdvisorId || '' })
                                }}>
                                Sorumlu seç
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
                <h5 className="mt-4">Satış ve komisyon geçmişi</h5>
                <p className="text-muted small">
                  Tutarlar satış anındaki anlaşmayı gösterir. Ödeme kaydı, yapılan ödemenin dekont/referans takibidir.
                </p>
                <div className="table-responsive">
                  <Table>
                    <thead>
                      <tr>
                        <th>Mülk / tarih</th>
                        <th>Satışı yapan</th>
                        <th>Satış bedeli</th>
                        <th>Toplam komisyon</th>
                        <th>Danışman payı</th>
                        <th>Şirket payı</th>
                        <th>Ödenen / kalan</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {deals
                        .filter((d) => d.stage === 'WON')
                        .map((d) => (
                          <tr key={d.id}>
                            <td>
                              {d.property.title}
                              <br />
                              <small>{localDate(d.closedAt)}</small>
                            </td>
                            <td>{name(d.closedById)}</td>
                            <td>{format(d.agreedPrice, d.currency)}</td>
                            <td>{format(d.commissionTotal, d.currency)}</td>
                            <td>{format(d.advisorShare, d.currency)}</td>
                            <td>{format(d.companyShare, d.currency)}</td>
                            <td>
                              {format(d.paidToAdvisor, d.currency)} / {format(Number(d.advisorShare) - Number(d.paidToAdvisor), d.currency)}
                            </td>
                            <td>
                              <Button variant="outline-secondary" size="sm" onClick={() => open('DETAIL', d)}>
                                Geçmiş
                              </Button>
                              {data.canPay && (
                                <Button className="mt-1" size="sm" onClick={() => open('PAYMENT', d)}>
                                  Ödeme kaydı
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </Table>
                </div>
                {!deals.some((d) => d.stage === 'WON') && (
                  <p className="text-muted">Henüz bu akışta kaydedilmiş satış yok. Geçmiş kayıtlar için kişi veya tutar tahmin edilmez.</p>
                )}
              </>
            )}
            {tab === 'reports' && (
              <>
                <div className="row g-3 mb-4">
                  {[
                    ['Açık fırsat', deals.filter((d) => !['WON', 'LOST'].includes(d.stage)).length],
                    ['Tamamlanan satış', deals.filter((d) => d.stage === 'WON').length],
                    ['Geciken görev', pending.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length],
                    [
                      'Satışa dönüşüm',
                      `${deals.filter((d) => ['WON', 'LOST'].includes(d.stage)).length ? Math.round((deals.filter((d) => d.stage === 'WON').length / deals.filter((d) => ['WON', 'LOST'].includes(d.stage)).length) * 100) : 0}%`,
                    ],
                  ].map(([label, value]) => (
                    <div className="col-md-3" key={label}>
                      <Card body>
                        <small>{label}</small>
                        <h3>{value}</h3>
                      </Card>
                    </div>
                  ))}
                </div>
                <p className="small text-muted">Dönüşüm: tamamlanan satış / kapanan fırsat. Bu ekranın kayıt kapsamı üzerinden hesaplanır.</p>
                <h5>Para birimine göre komisyon</h5>
                {[...new Set(deals.filter((d) => d.stage === 'WON').map((d) => d.currency))].map((currency) => {
                  const rows = deals.filter((d) => d.stage === 'WON' && d.currency === currency)
                  return (
                    <p key={currency}>
                      <strong>{currency}</strong> · Şirket:{' '}
                      {format(
                        rows.reduce((s, d) => s + Number(d.companyShare), 0),
                        currency,
                      )}{' '}
                      · Danışmana kalan:{' '}
                      {format(
                        rows.reduce((s, d) => s + Number(d.advisorShare) - Number(d.paidToAdvisor), 0),
                        currency,
                      )}
                    </p>
                  )
                })}
                <h5>Müşteri kaynakları</h5>
                {[...new Set(data.customers.map((c) => c.kaynak || 'Belirtilmemiş'))].map((source) => (
                  <p key={source}>
                    {source}: {data.customers.filter((c) => (c.kaynak || 'Belirtilmemiş') === source).length} müşteri
                  </p>
                ))}
                <h5>Mal sahibi faaliyet raporu</h5>
                <p className="text-muted">Mülk bazında gösterim ve geri bildirim özetini açın, kontrol edip PDF olarak yazdırın.</p>
                {data.properties.map((p) => (
                  <div className="mb-2" key={p.id}>
                    <Link href={`/panel/crm/malik-raporu?propertyId=${p.id}`} target="_blank">
                      {p.title} — raporu aç
                    </Link>
                  </div>
                ))}
              </>
            )}
          </>
        )}
        <Modal show={!!dialog} onHide={() => !busy && setDialog('')} size="lg">
          <Form
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}>
            <Modal.Header closeButton>
              <Modal.Title>{title[dialog]}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              {error && <Alert variant="danger">{error}</Alert>}
              {dialog === 'CREATE' && (
                <>
                  {pickCustomer}
                  {pickProperty}
                  <Form.Label>Sorumlu danışman</Form.Label>
                  <MemberPicker value={form.advisorId ? [form.advisorId] : []} onChange={(ids) => setForm({ ...form, advisorId: ids[0] || '' })} />
                  {field('nextAction', 'Sonraki adım', 'text', false)}
                  {field('nextActionAt', 'Sonraki işlem tarihi', 'datetime-local', false)}
                </>
              )}
              {dialog === 'UPDATE' && (
                <>
                  <Form.Label>Aşama</Form.Label>
                  <Form.Select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
                    {Object.entries(DEAL_STAGES)
                      .filter(([k]) => k !== 'WON')
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </Form.Select>
                  {field('nextAction', 'Sonraki adım', 'text', false)}
                  {field('nextActionAt', 'İşlem tarihi', 'datetime-local', false)}
                  {form.stage === 'LOST' && field('lostReason', 'Kaybedilme nedeni')}
                </>
              )}
              {dialog === 'OFFER' && (
                <>
                  <Form.Label>Teklif veren</Form.Label>
                  <Form.Select value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })}>
                    <option value="BUYER">Alıcı</option>
                    <option value="OWNER">Mal sahibi — karşı teklif</option>
                  </Form.Select>
                  {field('amount', `Teklif tutarı (${selected?.currency})`, 'number')}
                  {field('validUntil', 'Geçerlilik tarihi', 'datetime-local', false)}
                  {field('note', 'Ödeme şekli ve teklif notu', 'text', false)}
                </>
              )}
              {dialog === 'CLOSE' && (
                <>
                  <Alert variant="info">
                    Satış kaydedildiğinde mülk satıldı olarak işaretlenir. Komisyon ve paylaşım satış geçmişine kaydedilir.
                  </Alert>
                  <Form.Label>Satışı yapan danışman / komisyon alacak kişi</Form.Label>
                  <MemberPicker value={form.closedById ? [form.closedById] : []} onChange={(ids) => setForm({ ...form, closedById: ids[0] || '' })} />
                  {field('agreedPrice', `Satış bedeli (${selected?.currency})`, 'number')}
                  {field('commissionTotal', 'Toplam komisyon', 'number')}
                  {field('advisorShare', 'Danışmana ayrılan tutar', 'number')}
                  <p>
                    Şirkete kalan: <strong>{format(Number(form.commissionTotal || 0) - Number(form.advisorShare || 0), selected?.currency)}</strong>
                  </p>
                </>
              )}
              {dialog === 'PAYMENT' && (
                <>
                  <p>
                    Alacaklı: {name(selected?.closedById)} · Kalan:{' '}
                    {format(Number(selected?.advisorShare) - Number(selected?.paidToAdvisor), selected?.currency)}
                  </p>
                  {field('amount', 'Yapılan ödeme tutarı', 'number')}
                  {field('reference', 'Dekont / benzersiz ödeme referansı')}
                </>
              )}
              {dialog === 'FOLLOW_UP' && (
                <>
                  {pickCustomer}
                  {pickProperty}
                  {field('title', 'Görev başlığı')}
                  {field('dueDate', 'Tarih ve saat', 'datetime-local')}
                  {form.dueDate &&
                    pending.some(
                      (t) =>
                        t.dueDate &&
                        Math.abs(Date.parse(t.dueDate) - Date.parse(form.dueDate)) < 3600000 &&
                        (t.assigneeUserIds?.includes(form.advisorId || data?.actorId || '') ||
                          t.assigneeUserId === (form.advisorId || data?.actorId)),
                    ) && (
                      <Alert variant="warning">
                        Seçili danışmanın bu saatin bir saat öncesi veya sonrasında başka bir görevi var. Süreler belirtilmediği için takvimden
                        kontrol edin.
                      </Alert>
                    )}
                  <MemberPicker value={form.advisorId ? [form.advisorId] : []} onChange={(ids) => setForm({ ...form, advisorId: ids[0] || '' })} />
                </>
              )}
              {dialog === 'SHARE' && (
                <>
                  {pickCustomer}
                  <p>Paylaşılacak mülkler (en fazla 10):</p>
                  {data?.properties
                    .filter((p) => p.status !== 'Sold')
                    .map((p) => (
                      <Form.Check
                        key={p.id}
                        label={p.title}
                        checked={shareIds.includes(p.id)}
                        onChange={(e) => setShareIds(e.target.checked ? [...shareIds, p.id] : shareIds.filter((id) => id !== p.id))}
                      />
                    ))}
                </>
              )}
              {dialog === 'ASSIGN_PROPERTY' && (
                <MemberPicker value={form.advisorId ? [form.advisorId] : []} onChange={(ids) => setForm({ ...form, advisorId: ids[0] || '' })} />
              )}
              {dialog === 'DETAIL' && selected && (
                <>
                  <h5>
                    {selected.customer.adSoyad} · {selected.property.title}
                  </h5>
                  <p>
                    {DEAL_STAGES[selected.stage]} {selected.lostReason}
                  </p>
                  <h6>Teklifler</h6>
                  {selected.offers.map((o) => (
                    <p key={o.id}>
                      {o.side === 'BUYER' ? 'Alıcı' : 'Mal sahibi'}: <strong>{format(o.amount, selected.currency)}</strong> · {o.note}
                      <br />
                      <small>{localDate(o.createdAt)}</small>
                    </p>
                  ))}
                  <h6>Ödemeler</h6>
                  {selected.payments.map((p) => (
                    <p key={p.id}>
                      {format(p.amount, selected.currency)} · {p.reference} · {localDate(p.paidAt)}
                    </p>
                  ))}
                  <h6>İşlem geçmişi</h6>
                  {selected.events.map((e) => (
                    <p key={e.id}>
                      {(
                        {
                          CREATE: 'Oluşturuldu',
                          UPDATE: 'Güncellendi',
                          OFFER: 'Teklif eklendi',
                          CLOSE: 'Satış tamamlandı',
                          PAYMENT: 'Ödeme kaydedildi',
                          PROPERTY_SOLD: 'Mülk başka müşteriye satıldı',
                        } as Record<string, string>
                      )[e.action] || e.action}{' '}
                      · {name(e.actorId)} · {localDate(e.createdAt)}
                    </p>
                  ))}
                </>
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline-secondary" onClick={() => setDialog('')} disabled={busy}>
                Kapat
              </Button>
              {dialog !== 'DETAIL' && (
                <Button type="submit" disabled={busy}>
                  {busy ? 'Kaydediliyor…' : 'Kaydet'}
                </Button>
              )}
            </Modal.Footer>
          </Form>
        </Modal>
      </Card.Body>
    </Card>
  )
}

/**
 * Shown when the page is opened from a listing's "Satıldı" button: records the sale in one
 * step (buyer, price, commission) instead of leaving the user on the general overview.
 */
function QuickSale({
  property,
  customers,
  users,
  canManage,
  actorId,
  onCreateDeal,
  onSold,
}: {
  property?: Data['properties'][number]
  customers: Data['customers']
  users: Data['users']
  canManage: boolean
  actorId: string
  onCreateDeal: () => void
  onSold: () => void
}) {
  const [form, setForm] = useState({ customerId: '', agreedPrice: '', commissionTotal: '', advisorShare: '', closedById: '' })
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false)
  if (!property) return <Alert variant="warning">Bu ilan bulunamadı; silinmiş olabilir.</Alert>
  const sold = done || property.status === 'Sold'
  const closedById = form.closedById || property.portfolioAdvisorId || actorId
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value })
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (Number(form.advisorShare || 0) > Number(form.commissionTotal || 0)) return setError('Danışman payı toplam komisyondan büyük olamaz.')
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/crm/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SELL',
          propertyId: property!.id,
          customerId: form.customerId,
          agreedPrice: form.agreedPrice,
          commissionTotal: form.commissionTotal || '0',
          advisorShare: form.advisorShare || '0',
          closedById,
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Satış kaydedilemedi')
      setDone(true)
      onSold()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satış kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="border border-primary rounded p-3 mb-4">
      <h5 className="mb-1">Satış kaydı: {property.title}</h5>
      {sold ? (
        <Alert variant="success" className="mb-0 mt-2">
          Bu mülk satıldı olarak kaydedildi; yayından ve ilan listelerinden kalktı, arşivde duruyor.{' '}
          <Link href="/property/list?archive=1">Arşivi aç</Link> · <Link href="/property/list">İlan listesine dön</Link>
        </Alert>
      ) : !canManage ? (
        <Alert variant="info" className="mb-0 mt-2">
          Satışı ve komisyonu kaydetme yetkisi yönetici / finans rolündedir. Alıcıyla bir fırsat açabilirsiniz; yöneticiniz satışı buradan tamamlar.
          <div className="mt-2 d-flex flex-wrap gap-2">
            <Button size="sm" onClick={onCreateDeal}>
              Alıcıyla fırsat aç
            </Button>
            <Link className="btn btn-sm btn-outline-secondary" href="/property/list">
              İlan listesine dön
            </Link>
          </div>
          <small className="d-block mt-2">Mülk sizin satışınız olmadan elden çıktıysa ilan listesindeki ✓ düğmesinden “Başkası sattı” veya “Vazgeçti” seçerek arşive alabilirsiniz.</small>
        </Alert>
      ) : (
        <Form onSubmit={save} className="mt-2">
          <p className="text-muted small">Alıcıyı ve tutarları girin. Kaydedince mülk satıldı olur, yayından ve listelerden kalkar; komisyon satış geçmişine işlenir.</p>
          {error && <Alert variant="danger">{error}</Alert>}
          <fieldset disabled={busy} className="row g-3 align-items-end">
            <Form.Group className="col-md-6 col-xl-3" controlId="quick-sale-customer">
              <Form.Label>Alıcı müşteri *</Form.Label>
              <Form.Select required value={form.customerId} onChange={set('customerId')}>
                <option value="">Seçin</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.adSoyad}
                  </option>
                ))}
              </Form.Select>
              <Form.Text>
                Listede yoksa önce{' '}
                <Link href="/customers/add" target="_blank">
                  müşteri kaydı
                </Link>{' '}
                açıp sayfayı yenileyin.
              </Form.Text>
            </Form.Group>
            <Form.Group className="col-md-6 col-xl-2" controlId="quick-sale-price">
              <Form.Label>Satış bedeli ({property.currency}) *</Form.Label>
              <Form.Control required type="number" min={0} step="0.01" value={form.agreedPrice} onChange={set('agreedPrice')} />
            </Form.Group>
            <Form.Group className="col-md-4 col-xl-2" controlId="quick-sale-commission">
              <Form.Label>Toplam komisyon</Form.Label>
              <Form.Control type="number" min={0} step="0.01" placeholder="0" value={form.commissionTotal} onChange={set('commissionTotal')} />
            </Form.Group>
            <Form.Group className="col-md-4 col-xl-2" controlId="quick-sale-share">
              <Form.Label>Danışman payı</Form.Label>
              <Form.Control type="number" min={0} step="0.01" placeholder="0" value={form.advisorShare} onChange={set('advisorShare')} />
            </Form.Group>
            <Form.Group className="col-md-4 col-xl-3" controlId="quick-sale-advisor">
              <Form.Label>Satışı yapan danışman</Form.Label>
              <Form.Select value={closedById} onChange={set('closedById')}>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <div className="col-12 d-flex flex-wrap gap-2">
              <Button type="submit">{busy ? 'Kaydediliyor…' : 'Satışı kaydet ve ilanı kaldır'}</Button>
              <Link className="btn btn-outline-secondary" href="/property/list">
                Vazgeç
              </Link>
            </div>
          </fieldset>
        </Form>
      )}
    </div>
  )
}
