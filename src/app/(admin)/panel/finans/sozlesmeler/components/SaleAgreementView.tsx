'use client'

import { useEffect, useState } from 'react'
import { Alert, Button, Card, Col, Form, Row, Table } from 'react-bootstrap'
import AmountInput from './AmountInput'
import CustomerPicker from './CustomerPicker'
import { emptySaleAgreement, parseAgreement, agreementSections, agreementTotals, money, type SaleAgreementData } from '@/lib/sale-agreement'

const api = '/api/finans/contracts/sale-agreements'
type Saved = { id: string; title: string; updatedAt: string; templateId?: string }
export default function SaleAgreementView({initialKind = 'SWAP', initialRecord}: {initialKind?: 'SALE' | 'SWAP'; initialRecord?: {id: string; data: SaleAgreementData}}) {
  const [data, setData] = useState(() => initialRecord?.data || {...emptySaleAgreement(), kind: initialKind})
  const [id, setId] = useState<string | null>(initialRecord?.id || null)
  const [items, setItems] = useState<Saved[]>([])
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const totals = agreementTotals(data)
  const change = (patch: Partial<SaleAgreementData>) => { setData(d => ({ ...d, ...patch })); setDirty(true); setMessage('') }
  async function refresh() {
    const r = await fetch(api)
    if (!r.ok) throw new Error('Kayıt listesi alınamadı.')
    setItems((await r.json()).filter((item: Saved) => ['alim_satim','satis_takas'].includes(item.templateId || 'satis_takas')))
  }
  useEffect(() => { refresh().catch(e => setError(e.message)) }, [])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  async function save(pdf: boolean) {
    setError(''); setMessage('')
    try {
      const payload = parseAgreement(data, pdf)
      setBusy(true)
      const r = await fetch(id ? `${api}/${id}` : api, { method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const result = await r.json()
      if (!r.ok) throw new Error(result.error || 'Kayıt başarısız.')
      setId(result.id); setDirty(false); setMessage('Sözleşme kaydedildi.')
      if (pdf) {
        const response = await fetch(`${api}/${result.id}?format=pdf`)
        if (!response.ok) { const failure = await response.json(); throw new Error(failure.error || 'PDF oluşturulamadı.') }
        const url = URL.createObjectURL(await response.blob())
        const a = document.createElement('a'); a.href = url; a.download = `new-world-sozlesme-${payload.date}.pdf`; a.click()
        setTimeout(() => URL.revokeObjectURL(url), 60000)
        setMessage('Sözleşme kaydedildi ve PDF indirildi.')
      }
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'İşlem tamamlanamadı.') }
    finally { setBusy(false) }
  }
  async function open(item: Saved) {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler var. Diğer sözleşmeyi açmak istiyor musunuz?')) return
    setBusy(true); setError(''); setMessage('')
    try {
      const r = await fetch(`${api}/${item.id}`), result = await r.json()
      if (!r.ok) throw new Error(result.error || 'Sözleşme açılamadı.')
      setData(result.data); setId(result.id); setDirty(false); setPreview(false)
    } catch (e) { setError(e instanceof Error ? e.message : 'Sözleşme açılamadı.') }
    finally { setBusy(false) }
  }
  function fresh() {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler var. Boş sözleşme açmak istiyor musunuz?')) return
    setData(emptySaleAgreement()); setId(null); setDirty(false); setPreview(false); setMessage(''); setError('')
  }
  const field = (key: 'title' | 'date' | 'buyerOneShare' | 'deposit' | 'depositTl' | 'paymentDays' | 'transferDays' | 'copies' | 'witness', label: string, type = 'text', md = 6) => (
    <Col md={md}><Form.Group controlId={`agreement-${key}`}><Form.Label>{label}</Form.Label>{['deposit','depositTl'].includes(key)?<AmountInput value={data[key]} onChange={value=>change({[key]:value})}/> : <Form.Control type={type} value={data[key]} onChange={e => change({ [key]: e.target.value })} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} />}</Form.Group></Col>
  )
  return <div>
    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
      <div><h4>Satış / Takas Sözleşmesi</h4><p className="text-muted mb-0">Bilgileri doldurun, taslağı kaydedin ve New World logolu sözleşmeyi PDF olarak indirin.</p></div>
      <Button variant="outline-primary" onClick={fresh} disabled={busy}>Yeni boş sözleşme</Button>
    </div>
    {error && <Alert variant="danger" role="alert">{error}</Alert>}
    {message && <Alert variant="success" role="status">{message}</Alert>}
    <fieldset disabled={busy}>
    <Card className="mb-3"><Card.Body><Row className="g-3">
      {field('title', 'Kayıt adı *')}{field('date', 'Sözleşme tarihi *', 'date', 3)}
      <Col md={3}><Form.Group controlId="agreement-kind"><Form.Label>Sözleşme türü</Form.Label><Form.Select value={data.kind} onChange={e => change({ kind: e.target.value as SaleAgreementData['kind'] })}><option value="SWAP">Satış vaadi ve takas</option><option value="SALE">Satış vaadi</option></Form.Select></Form.Group></Col>
    </Row></Card.Body></Card>
    <Card className="mb-3"><Card.Header><strong>1. Taraflar ve hisseler</strong></Card.Header><Card.Body>
      <div className="mb-2"><CustomerPicker individual onSelect={party=>change({seller:{name:party.name,tc:party.tc}})}/></div><Row className="g-3 mb-3"><Col md={6}><Form.Group controlId="agreement-seller-name"><Form.Label>Devreden / satıcı adı soyadı *</Form.Label><Form.Control value={data.seller.name} maxLength={100} onChange={e => change({ seller: { ...data.seller, name: e.target.value } })} /></Form.Group></Col><Col md={6}><Form.Group controlId="agreement-seller-tc"><Form.Label>Satıcı T.C. kimlik numarası *</Form.Label><Form.Control inputMode="numeric" maxLength={11} value={data.seller.tc} onChange={e => change({ seller: { ...data.seller, tc: e.target.value.replace(/\D/g, '') } })} /></Form.Group></Col></Row>
      <Form.Group controlId="agreement-buyers" className="mb-3"><Form.Label>Alıcı sayısı</Form.Label><Form.Select value={data.buyers.length} onChange={e => change({ buyers: e.target.value === '1' ? [data.buyers[0]] : [data.buyers[0], { name: '', tc: '' }], buyerOneShare: '50' })}><option value="1">1 alıcı (tam hisse)</option><option value="2">2 alıcı (hisseli)</option></Form.Select></Form.Group>
      {data.buyers.map((party, i) => <Row className="g-3 mb-3" key={i}><Col xs={12}><CustomerPicker individual onSelect={party=>change({buyers:data.buyers.map((p,n)=>n===i?{name:party.name,tc:party.tc}:p)})}/></Col><Col md={6}><Form.Group controlId={`agreement-buyer-${i}-name`}><Form.Label>{i + 1}. alıcı adı soyadı *</Form.Label><Form.Control maxLength={100} value={party.name} onChange={e => change({ buyers: data.buyers.map((p, n) => n === i ? { ...p, name: e.target.value } : p) })} /></Form.Group></Col><Col md={6}><Form.Group controlId={`agreement-buyer-${i}-tc`}><Form.Label>{i + 1}. alıcı T.C. kimlik numarası *</Form.Label><Form.Control inputMode="numeric" maxLength={11} value={party.tc} onChange={e => change({ buyers: data.buyers.map((p, n) => n === i ? { ...p, tc: e.target.value.replace(/\D/g, '') } : p) })} /></Form.Group></Col></Row>)}
      {data.buyers.length === 2 && <Row className="g-3">{field('buyerOneShare', '1. alıcının hissesi (%)', 'number')}<Col md={6}><Form.Label>2. alıcının hissesi</Form.Label><div className="form-control bg-body-tertiary">%{money(100 - Number(data.buyerOneShare))}</div></Col></Row>}
      {data.kind === 'SWAP' && <p className="text-muted mt-3 mb-0">Takas verilecek ikinci taşınmazın maliki 1. alıcıdır.</p>}
    </Card.Body></Card>
    <Card className="mb-3"><Card.Header><strong>2. Gayrimenkuller</strong></Card.Header><Card.Body><Row className="g-3">
      {(['property', ...(data.kind === 'SWAP' ? ['exchange'] : [])] as const).map(key => {
        const k = key as 'property' | 'exchange'
        return <Col md={data.kind === 'SWAP' ? 6 : 12} key={k}><h6>{k === 'property' ? 'Satılacak taşınmaz' : 'Takas verilecek taşınmaz'}</h6><Form.Group controlId={`agreement-${k}-description`} className="mb-3"><Form.Label>Adres ve tapu bilgileri *</Form.Label><Form.Control as="textarea" rows={4} maxLength={1800} placeholder="İl, ilçe, mahalle, ada, parsel, site, blok, kat ve bağımsız bölüm numarası" value={data[k].description} onChange={e => change({ [k]: { ...data[k], description: e.target.value } })} /></Form.Group><Form.Group controlId={`agreement-${k}-value`}><Form.Label>Kararlaştırılan değer (TL) *</Form.Label><AmountInput value={data[k].value} onChange={value => change({ [k]: { ...data[k], value } })} /></Form.Group></Col>
      })}
    </Row></Card.Body></Card>
    <Card className="mb-3"><Card.Header><strong>3. Ödeme ve devir koşulları</strong></Card.Header><Card.Body><Row className="g-3">
      {field('deposit', 'Ödenmiş kapora tutarı', 'number', 4)}
      <Col md={4}><Form.Group controlId="agreement-currency"><Form.Label>Kapora para birimi</Form.Label><Form.Select value={data.depositCurrency} onChange={e => change({ depositCurrency: e.target.value as SaleAgreementData['depositCurrency'] })}><option value="TRY">TL</option><option value="EUR">Euro</option><option value="USD">ABD Doları</option></Form.Select></Form.Group></Col>
      {data.depositCurrency !== 'TRY' && field('depositTl', 'Kaporanın kararlaştırılan TL karşılığı', 'number', 4)}
      <Col xs={12}><Alert variant="info" className="mb-0"><strong>{data.kind === 'SWAP' ? 'Değer farkı' : 'Satış bedeli'}: {money(totals.difference)} TL</strong><br />{data.depositCurrency !== 'TRY' && Number(data.deposit) > 0 && !data.depositTl ? 'Kapora TL karşılığı boşsa, PDF’de tarafların bunu yazılı olarak belirleyeceği belirtilir.' : `Kapora sonrası kalan: ${money(totals.remaining)} TL`}{totals.signedDifference < 0 && <div>Değer farkını satıcı, 1. alıcıya ödeyecek.</div>}</Alert></Col>
      {field('paymentDays', 'Kalan ödeme kaç gün içinde yapılacak? *', 'number')}{field('transferDays', 'Tüm devir işlemleri kaç gün içinde bitecek? *', 'number')}
      <Col xs={12}><Form.Group controlId="agreement-transfer"><Form.Label>Tapu / hak devri nasıl ve nerede yapılacak? *</Form.Label><Form.Control as="textarea" rows={4} maxLength={1200} value={data.transferPlace} onChange={e => change({ transferPlace: e.target.value })} placeholder="Her taşınmaz için devri yapacak kişiyi, devralanı ve işlem yerini yazın." /></Form.Group></Col>
      {field('copies', 'Nüsha sayısı *', 'number')}{field('witness', 'Tanık adı soyadı (isteğe bağlı)')}
      <Col xs={12}><Form.Group controlId="agreement-extra"><Form.Label>Ek koşullar (isteğe bağlı)</Form.Label><Form.Control as="textarea" rows={3} maxLength={4000} value={data.extraTerms} onChange={e => change({ extraTerms: e.target.value })} /></Form.Group></Col>
    </Row></Card.Body></Card>
    <div className="d-flex gap-2 flex-wrap mb-3"><Button onClick={() => save(true)}>{busy ? 'İşleniyor…' : 'Kaydet ve PDF indir'}</Button><Button variant="outline-primary" onClick={() => save(false)}>Taslağı kaydet</Button><Button variant="outline-secondary" onClick={() => setPreview(v => !v)}>{preview ? 'Metni gizle' : 'Sözleşme metnini önizle'}</Button>{dirty && <span className="align-self-center text-muted">Kaydedilmemiş değişiklikler var</span>}</div>
    </fieldset>
    {preview && <Card className="mb-3"><Card.Body><h5>Sözleşme metni önizlemesi</h5>{agreementSections(data).map(s => <section key={s.title}><h6 className="mt-3">{s.title}</h6>{s.paragraphs.map((p, i) => <p key={i} style={{ whiteSpace: 'pre-wrap' }}>{p}</p>)}</section>)}</Card.Body></Card>}
    <Card><Card.Header><strong>Kayıtlı satış / takas sözleşmeleri</strong></Card.Header><Card.Body>
      {items.length === 0 ? <p className="text-muted mb-0">Henüz kaydedilmiş satış / takas sözleşmesi yok.</p> : <Table responsive className="mb-0"><thead><tr><th>Kayıt adı</th><th>Son güncelleme</th><th>İşlem</th></tr></thead><tbody>{items.map(item => <tr key={item.id}><td>{item.title}</td><td>{new Date(item.updatedAt).toLocaleString('tr-TR')}</td><td><Button size="sm" variant="outline-primary" disabled={busy} onClick={() => open(item)}>Aç / düzenle</Button></td></tr>)}</tbody></Table>}
    </Card.Body></Card>
  </div>
}
