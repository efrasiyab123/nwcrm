'use client'

import { useState, useEffect } from 'react'
import { Card, Form, Row, Col, Button, Table, Nav, Tab } from 'react-bootstrap'
import { toast } from 'react-toastify'

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 }).format(n)
}

type HesaplamaSonuc = {
  vergiDurumu: string
  vergiDurumuAciklama: string
  besYilAsildi: boolean
  endeksOrani: number | null
  endekslenmisMaliyet: number | null
  toplamMaliyet: number | null
  satisNet: number | null
  brutKazanc: number | null
  istisnaTutari: number
  vergilendirilebilirTutar: number | null
  tahminiVergi: number
  istisnaParametre: number
  gvDilimleri: { ustLimit: number; oran: number }[]
}

type SavedRow = {
  id: string
  propertyId: string
  alisTarihi: string
  satisTarihi: string
  alisBedeli: number
  satisBedeli: number
  property: { id: string; title: string }
}

export default function DegerArtisView() {
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [savedList, setSavedList] = useState<SavedRow[]>([])
  const [loading, setLoading] = useState(false)
  const [hesaplama, setHesaplama] = useState<HesaplamaSonuc | null>(null)
  const [form, setForm] = useState({
    propertyId: '',
    alisTarihi: '',
    alisBedeli: '',
    tapuMasraflari: '0',
    digerGiderler: '0',
    satisTarihi: '',
    satisBedeli: '',
    satisMasraflari: '0',
    yiUfeAlis: '',
    yiUfeSatis: '',
    notes: '',
  })

  useEffect(() => {
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    fetch('/api/vergi/deger-artis').then((r) => r.json()).then((d) => setSavedList(Array.isArray(d) ? d : []))
  }, [])

  const update = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }))

  const handleHesapla = () => {
    if (!form.alisTarihi || !form.satisTarihi) {
      toast.warning('Alış ve satış tarihi girin.')
      return
    }
    if (!form.yiUfeAlis || !form.yiUfeSatis) {
      toast.warning('Alış ve satış Yİ-ÜFE endeks değerlerini girin (TÜİK\'ten alabilirsiniz).')
      return
    }
    setLoading(true)
    fetch('/api/vergi/deger-artis/hesapla', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        alisTarihi: form.alisTarihi,
        alisBedeli: Number(form.alisBedeli) || 0,
        tapuMasraflari: Number(form.tapuMasraflari) || 0,
        digerGiderler: Number(form.digerGiderler) || 0,
        satisTarihi: form.satisTarihi,
        satisBedeli: Number(form.satisBedeli) || 0,
        satisMasraflari: Number(form.satisMasraflari) || 0,
        yiUfeAlis: Number(form.yiUfeAlis) || 1,
        yiUfeSatis: Number(form.yiUfeSatis) || 1,
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setHesaplama(d)
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }

  const handleKaydet = () => {
    if (!form.propertyId || !form.alisTarihi || !form.satisTarihi) {
      toast.warning('Taşınmaz, alış ve satış tarihi zorunludur.')
      return
    }
    if (!form.yiUfeAlis || !form.yiUfeSatis) {
      toast.warning('Yİ-ÜFE alış ve satış değerlerini girin.')
      return
    }
    setLoading(true)
    fetch('/api/vergi/deger-artis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        propertyId: form.propertyId,
        alisTarihi: form.alisTarihi,
        alisBedeli: Number(form.alisBedeli) || 0,
        tapuMasraflari: Number(form.tapuMasraflari) || 0,
        digerGiderler: Number(form.digerGiderler) || 0,
        satisTarihi: form.satisTarihi,
        satisBedeli: Number(form.satisBedeli) || 0,
        satisMasraflari: Number(form.satisMasraflari) || 0,
        yiUfeAlis: Number(form.yiUfeAlis) || 1,
        yiUfeSatis: Number(form.yiUfeSatis) || 1,
        notes: form.notes || undefined,
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Kaydedildi.')
        setHesaplama(d.hesaplama)
        setSavedList((prev) => [{ ...d, alisTarihi: d.alisTarihi, satisTarihi: d.satisTarihi }, ...prev])
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }

  return (
    <>
      <Card className="mb-3">
        <Card.Header><strong>Değer Artış Kazancı Hesaplama</strong></Card.Header>
        <Card.Body>
          <p className="small text-muted mb-3">
            5 yıllık elde tutma süresi aşılmışsa vergi yok; aşılmamışsa Yİ-ÜFE endekslemesi ile vergilendirilebilir kazanç ve tahmini vergi hesaplanır.
          </p>
          <Row className="g-2">
            <Col md={12}>
              <Form.Group className="mb-2">
                <Form.Label>Taşınmaz</Form.Label>
                <Form.Select value={form.propertyId} onChange={(e) => update('propertyId', e.target.value)}>
                  <option value="">Seçiniz (kayıt için zorunlu)</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <h6 className="text-muted">Alış bilgileri</h6>
              <Form.Group className="mb-2"><Form.Label>Alış tarihi *</Form.Label><Form.Control type="date" value={form.alisTarihi} onChange={(e) => update('alisTarihi', e.target.value)} /></Form.Group>
              <Form.Group className="mb-2"><Form.Label>Alış bedeli (₺)</Form.Label><Form.Control type="number" step={0.01} value={form.alisBedeli} onChange={(e) => update('alisBedeli', e.target.value)} /></Form.Group>
              <Form.Group className="mb-2"><Form.Label>Tapu masrafları (₺)</Form.Label><Form.Control type="number" step={0.01} value={form.tapuMasraflari} onChange={(e) => update('tapuMasraflari', e.target.value)} /></Form.Group>
              <Form.Group className="mb-2"><Form.Label>Diğer giderler (₺)</Form.Label><Form.Control type="number" step={0.01} value={form.digerGiderler} onChange={(e) => update('digerGiderler', e.target.value)} /></Form.Group>
            </Col>
            <Col md={6}>
              <h6 className="text-muted">Satış bilgileri</h6>
              <Form.Group className="mb-2"><Form.Label>Satış tarihi *</Form.Label><Form.Control type="date" value={form.satisTarihi} onChange={(e) => update('satisTarihi', e.target.value)} /></Form.Group>
              <Form.Group className="mb-2"><Form.Label>Satış bedeli (₺)</Form.Label><Form.Control type="number" step={0.01} value={form.satisBedeli} onChange={(e) => update('satisBedeli', e.target.value)} /></Form.Group>
              <Form.Group className="mb-2"><Form.Label>Satış masrafları (₺)</Form.Label><Form.Control type="number" step={0.01} value={form.satisMasraflari} onChange={(e) => update('satisMasraflari', e.target.value)} placeholder="Komisyon vb." /></Form.Group>
            </Col>
            <Col md={12}><hr /></Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Alış tarihindeki Yİ-ÜFE endeksi *</Form.Label>
                <Form.Control type="number" step={0.0001} value={form.yiUfeAlis} onChange={(e) => update('yiUfeAlis', e.target.value)} placeholder="TÜİK Yİ-ÜFE" />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Satış tarihindeki Yİ-ÜFE endeksi *</Form.Label>
                <Form.Control type="number" step={0.0001} value={form.yiUfeSatis} onChange={(e) => update('yiUfeSatis', e.target.value)} placeholder="TÜİK Yİ-ÜFE" />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group className="mb-2"><Form.Label>Not</Form.Label><Form.Control as="textarea" rows={1} value={form.notes} onChange={(e) => update('notes', e.target.value)} /></Form.Group>
            </Col>
            <Col md={12}>
              <Button variant="primary" className="me-2" onClick={handleHesapla} disabled={loading}>{loading ? 'Hesaplanıyor...' : 'Hesapla (simülasyon)'}</Button>
              <Button variant="success" onClick={handleKaydet} disabled={loading}>Kaydet</Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {hesaplama && (
        <>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <Card className={hesaplama.besYilAsildi ? 'border-success' : 'border-warning'}>
                <Card.Body className="py-2 text-center">
                  <span className="small text-muted d-block">5 yıl durumu</span>
                  <strong>{hesaplama.besYilAsildi ? 'Aştı' : 'Aşmadı'}</strong>
                </Card.Body>
              </Card>
            </Col>
            <Col md={2}>
              <Card className="mb-0"><Card.Body className="py-2 text-center"><span className="small text-muted d-block">Endekslenmiş maliyet</span><strong>{hesaplama.endekslenmisMaliyet != null ? formatMoney(hesaplama.endekslenmisMaliyet) : '—'}</strong></Card.Body></Card>
            </Col>
            <Col md={2}>
              <Card className="mb-0"><Card.Body className="py-2 text-center"><span className="small text-muted d-block">Brüt kazanç</span><strong>{hesaplama.brutKazanc != null ? formatMoney(hesaplama.brutKazanc) : '—'}</strong></Card.Body></Card>
            </Col>
            <Col md={2}>
              <Card className="mb-0"><Card.Body className="py-2 text-center"><span className="small text-muted d-block">İstisna</span><strong>{formatMoney(hesaplama.istisnaTutari)}</strong></Card.Body></Card>
            </Col>
            <Col md={2}>
              <Card className="mb-0"><Card.Body className="py-2 text-center"><span className="small text-muted d-block">Vergilendirilebilir tutar</span><strong>{hesaplama.vergilendirilebilirTutar != null ? formatMoney(hesaplama.vergilendirilebilirTutar) : '—'}</strong></Card.Body></Card>
            </Col>
            <Col md={2}>
              <Card className="mb-0 border-primary"><Card.Body className="py-2 text-center"><span className="small text-muted d-block">Tahmini vergi</span><strong>{formatMoney(hesaplama.tahminiVergi)}</strong></Card.Body></Card>
            </Col>
          </Row>

          <Card className="mb-3">
            <Card.Body className="py-2">
              <strong>Vergi durumu:</strong> {hesaplama.vergiDurumuAciklama}
            </Card.Body>
          </Card>

          <Tab.Container defaultActiveKey="detay">
            <Nav variant="tabs">
              <Nav.Item><Nav.Link eventKey="detay">Hesaplama detayı</Nav.Link></Nav.Item>
              <Nav.Item><Nav.Link eventKey="yife">Yİ-ÜFE endeks bilgileri</Nav.Link></Nav.Item>
              <Nav.Item><Nav.Link eventKey="tarife">İstisna ve vergi tarifesi</Nav.Link></Nav.Item>
              <Nav.Item><Nav.Link eventKey="rapor">Rapor</Nav.Link></Nav.Item>
            </Nav>
            <Tab.Content className="border p-3 mt-0">
              <Tab.Pane eventKey="detay">
                <table className="table table-sm table-bordered mb-0">
                  <tbody>
                    <tr><td>Endeks oranı (Satış Yİ-ÜFE / Alış Yİ-ÜFE)</td><td>{hesaplama.endeksOrani != null ? hesaplama.endeksOrani.toFixed(4) : '—'}</td></tr>
                    <tr><td>Endekslenmiş maliyet (alış bedeli × endeks oranı)</td><td>{hesaplama.endekslenmisMaliyet != null ? formatMoney(hesaplama.endekslenmisMaliyet) : '—'}</td></tr>
                    <tr><td>Toplam maliyet (endekslenmiş + tapu + diğer giderler)</td><td>{hesaplama.toplamMaliyet != null ? formatMoney(hesaplama.toplamMaliyet) : '—'}</td></tr>
                    <tr><td>Satış net (satış bedeli − satış masrafları)</td><td>{hesaplama.satisNet != null ? formatMoney(hesaplama.satisNet) : '—'}</td></tr>
                    <tr><td>Brüt kazanç</td><td>{hesaplama.brutKazanc != null ? formatMoney(hesaplama.brutKazanc) : '—'}</td></tr>
                    <tr><td>İstisna düşümü</td><td>{formatMoney(hesaplama.istisnaTutari)}</td></tr>
                    <tr><td>Vergilendirilebilir tutar</td><td>{hesaplama.vergilendirilebilirTutar != null ? formatMoney(hesaplama.vergilendirilebilirTutar) : '—'}</td></tr>
                    <tr><td>Tahmini gelir vergisi</td><td><strong>{formatMoney(hesaplama.tahminiVergi)}</strong></td></tr>
                  </tbody>
                </table>
              </Tab.Pane>
              <Tab.Pane eventKey="yife">
                <p className="small text-muted">
                  Yİ-ÜFE (Yurt İçi Üretici Fiyat Endeksi) değerlerini TÜİK verilerinden alınız. Alış ve satış tarihlerine ait ay bazlı endeks değerleri kullanılır. İleride sistem otomatik API ile çekilebilir.
                </p>
              </Tab.Pane>
              <Tab.Pane eventKey="tarife">
                <p className="small text-muted mb-2">Yıllık istisna tutarı: {formatMoney(hesaplama.istisnaParametre)} (parametre olarak güncellenebilir).</p>
                <p className="small text-muted mb-2">Gelir vergisi tarifesi (kademeli):</p>
                <table className="table table-sm mb-0">
                  <thead><tr><th>Dilim (TL)</th><th>Oran</th></tr></thead>
                  <tbody>
                    {hesaplama.gvDilimleri.map((d, i) => (
                      <tr key={i}><td>— {d.ustLimit === Infinity ? 'üzeri' : d.ustLimit.toLocaleString('tr-TR')}</td><td>%{(d.oran * 100).toFixed(0)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </Tab.Pane>
              <Tab.Pane eventKey="rapor">
                <p className="text-muted small">PDF rapor çıktısı ileride eklenecektir.</p>
              </Tab.Pane>
            </Tab.Content>
          </Tab.Container>
        </>
      )}

      <Card className="mt-3">
        <Card.Header><strong>Kayıtlı hesaplamalar</strong></Card.Header>
        <Card.Body className="p-0">
          {savedList.length === 0 ? (
            <p className="text-muted p-3 mb-0">Henüz kayıt yok. Formu doldurup &quot;Kaydet&quot; ile kaydedebilirsiniz.</p>
          ) : (
            <Table size="sm" className="mb-0">
              <thead><tr><th>Taşınmaz</th><th>Alış tarihi</th><th>Satış tarihi</th><th>Alış bedeli</th><th>Satış bedeli</th></tr></thead>
              <tbody>
                {savedList.map((r) => (
                  <tr key={r.id}>
                    <td>{r.property?.title ?? '—'}</td>
                    <td>{r.alisTarihi ? new Date(r.alisTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                    <td>{r.satisTarihi ? new Date(r.satisTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                    <td>{formatMoney(r.alisBedeli)}</td>
                    <td>{formatMoney(r.satisBedeli)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </>
  )
}
