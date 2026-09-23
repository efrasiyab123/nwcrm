'use client'
import { useEffect, useState } from 'react'
import { Alert, Button, Card, Form, Table } from 'react-bootstrap'
import MemberPicker from './MemberPicker'
type Status = { google: { configured: boolean; connected: boolean }; hepsiemlak: { configured: boolean; canImport: boolean } }
type Listing = { realtyId: number; title: string; listingId: string; price: number; currency: string; cityName: string; countyName: string }
export default function IntegrationsPanel() {
  const [status, setStatus] = useState<Status | null>(null),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [items, setItems] = useState<Listing[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1),
    [advisor, setAdvisor] = useState<string[]>([]),
    [listingStatus, setListingStatus] = useState('ACTIVE')
  const load = async () => {
    const r = await fetch('/api/crm/integrations')
    const d = await r.json()
    if (!r.ok) throw new Error(d.error)
    setStatus(d)
  }
  useEffect(() => {
    load().catch((e) => setError(e.message))
  }, [])
  async function act(action: string) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const r = await fetch('/api/crm/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, page, status: listingStatus, ids: selected, advisorId: advisor[0] }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      if (d.content) {
        setItems(d.content)
        setPages(d.totalPages || 1)
        setSelected([])
      } else setMessage(d.message || 'Bağlantı kaldırıldı')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem tamamlanamadı')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}
      <div className="row g-3">
        <div className="col-lg-6">
          <Card body>
            <h5>Google Takvim</h5>
            <p>
              Birincil takviminizde son 7 gün ve gelecek 90 günün etkinliklerini kendi ajandanıza alın. Tekrar çektiğinizde aynı etkinlik çoğaltılmaz.
            </p>
            <p>
              Bağlantı: <strong>{status?.google.connected ? 'Bağlı' : status?.google.configured ? 'Bağlanmaya hazır' : 'Kurulum bekliyor'}</strong>
            </p>
            {!status?.google.configured && (
              <p className="text-muted">Google Cloud üzerinde Calendar API ve uygulamanın hesap bağlantısı ayarları tamamlanmalı.</p>
            )}
            <div className="d-flex flex-wrap gap-2">
              {status?.google.configured && (
                <a className="btn btn-outline-primary" href="/api/crm/integrations/google/connect">
                  {status.google.connected ? 'Hesabı yeniden bağla' : 'Google hesabımı bağla'}
                </a>
              )}
              {status?.google.connected && (
                <>
                  <Button disabled={busy} onClick={() => act('GOOGLE_IMPORT')}>
                    Takvimden çek
                  </Button>
                  <Button variant="outline-secondary" disabled={busy} onClick={() => act('GOOGLE_DISCONNECT')}>
                    Bağlantıyı kaldır
                  </Button>
                </>
              )}
            </div>
            <small className="text-muted d-block mt-3">
              Google → CRM aktarımı. CRM görevlerini Google’a almak için{' '}
              <a download href="/api/tasks/calendar">
                takvim dosyasını indirin
              </a>
              . Buradaki değişiklikler Google takviminize yazılmaz.
            </small>
          </Card>
        </div>
        <div className="col-lg-6">
          <Card body>
            <h5>Hepsiemlak</h5>
            <p>Hesabınızın API erişimine açık ilanlarını önizleyin ve seçtiklerinizi portföy taslağına aktarın.</p>
            <p>
              Bağlantı: <strong>{status?.hepsiemlak.configured ? 'Yapılandırılmış — erişim testi gerekli' : 'API erişimi bekleniyor'}</strong>
            </p>
            <p className="text-muted">
              Firma API anahtarı ve sunucunun statik IP tanımı gerekir. Hesabınızdaki mevcut ilanların API kapsamı sağlayıcı tarafından
              doğrulanmalıdır.
            </p>
            <a href="https://developers.hemlak.com/docs/authentication/" target="_blank" rel="noreferrer">
              Hepsiemlak bağlantı bilgileri
            </a>
          </Card>
        </div>
      </div>
      {status?.hepsiemlak.canImport && (
        <Card body className="mt-3">
          <h5>Hepsiemlak ilanlarını içeri al</h5>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <Form.Select
              aria-label="Hepsiemlak ilan durumu"
              style={{ maxWidth: 220 }}
              value={listingStatus}
              onChange={(e) => {
                setListingStatus(e.target.value)
                setItems([])
              }}>
              <option value="ACTIVE">Aktif ilanlar</option>
              <option value="PASSIVE">Pasif ilanlar</option>
            </Form.Select>
            <Form.Control
              aria-label="Hepsiemlak sayfası"
              type="number"
              min={1}
              style={{ maxWidth: 120 }}
              value={page}
              onChange={(e) => {
                setPage(Number(e.target.value))
                setItems([])
              }}
            />
            <Button disabled={busy || !status.hepsiemlak.configured} onClick={() => act('HEPSI_PREVIEW')}>
              İlanları önizle
            </Button>
          </div>
          {items.length > 0 && (
            <>
              <p>
                Sayfa {page} / {pages} · {selected.length} ilan seçili
              </p>
              <div className="table-responsive">
                <Table>
                  <thead>
                    <tr>
                      <th>Seç</th>
                      <th>İlan</th>
                      <th>Bölge</th>
                      <th>Fiyat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((p) => (
                      <tr key={p.realtyId}>
                        <td>
                          <Form.Check
                            aria-label={`${p.title} ilanını seç`}
                            checked={selected.includes(String(p.realtyId))}
                            onChange={(e) =>
                              setSelected(e.target.checked ? [...selected, String(p.realtyId)] : selected.filter((id) => id !== String(p.realtyId)))
                            }
                          />
                        </td>
                        <td>
                          {p.title}
                          <small className="d-block">{p.listingId}</small>
                        </td>
                        <td>
                          {p.cityName} / {p.countyName}
                        </td>
                        <td>
                          {Number(p.price).toLocaleString('tr-TR')} {p.currency}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              <Form.Label>Aktarılan mülklerin portföy sorumlusu</Form.Label>
              <MemberPicker value={advisor} onChange={setAdvisor} />
              <Button className="mt-3" disabled={busy || !selected.length || !advisor.length} onClick={() => act('HEPSI_IMPORT')}>
                Seçilenleri taslak olarak aktar
              </Button>
              <p className="small text-muted mt-2">Daha önce aktarılan ilanlar atlanır. İçerik kontrol edilene kadar web sitenizde yayınlanmaz.</p>
            </>
          )}
        </Card>
      )}
    </>
  )
}
