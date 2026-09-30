'use client'

import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, Col, Form, Row } from 'react-bootstrap'
import { DOCUMENT_CATALOG, emptyDocument, getDocumentTemplate, type DocumentDraft } from '@/lib/document-catalog'
import { documentBody, documentNotice, DOCUMENT_SOURCES, parseDocumentDraft } from '@/lib/document-draft'
import type { SaleAgreementData } from '@/lib/sale-agreement'
import AmountInput from './AmountInput'
import { installmentPlan, syncNoteAmounts } from '@/lib/installment-plan'
import CustomerPicker from './CustomerPicker'
import SaleAgreementView from './SaleAgreementView'

const api = '/api/finans/contracts/sale-agreements'
type Saved = {id: string; title: string; templateId: string; updatedAt: string}
export default function DocumentCenter() {
  const [prefillNotice, setPrefillNotice] = useState('')
  useEffect(() => {
    const propertyId = new URLSearchParams(window.location.search).get('propertyId')
    if (!propertyId) return
    let live = true
    fetch(`/api/finans/contracts/prefill?propertyId=${encodeURIComponent(propertyId)}`).then(async r => {
      const result = await r.json(); if (!r.ok) throw new Error(result.error)
      if (live) { setRecord({ id: '', data: result.data }); setSelected('alim_satim'); setPrefillNotice(result.notice) }
    }).catch(e => { if (live) setError(e.message) })
    return () => { live = false }
  }, [])
  const [selected, setSelected] = useState('')
  const [record, setRecord] = useState<{id: string; data: DocumentDraft | SaleAgreementData} | null>(null)
  const [items, setItems] = useState<Saved[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Tümü')
  const [error, setError] = useState('')
  useEffect(() => { if (!selected) fetch(api).then(async r => {if (!r.ok) throw new Error('Kayıtlar alınamadı.'); setItems(await r.json())}).catch(e => setError(e.message)) }, [selected])
  async function open(item: Saved) {
    try { const r = await fetch(`${api}/${item.id}`); const result = await r.json(); if (!r.ok) throw new Error(result.error); setRecord(result); setSelected(item.templateId) } catch(e) {setError(e instanceof Error ? e.message : 'Kayıt açılamadı.')}
  }
  const t = getDocumentTemplate(selected)
  if (t) return <div><Button className="mb-3" variant="outline-secondary" onClick={() => {if (window.confirm('Belge seçimine dönülsün mü? Kaydetmediğiniz değişiklikler kaybolur.')) {setSelected('');setRecord(null)}}}>← Belge türlerine dön</Button>
    <p className="text-muted">1. Belge seçimi → <strong>2. Bilgileri doldurun</strong> → 3. Önizleyin ve PDF indirin</p>
    {prefillNotice && <Alert variant="info">{prefillNotice}</Alert>}
    {documentNotice(t.id) && <Alert variant="warning">{documentNotice(t.id)}</Alert>}
    {t.mode === 'sale' || t.mode === 'swap' ? <SaleAgreementView key={record?.id || selected} initialKind={t.mode === 'sale' ? 'SALE' : 'SWAP'} initialRecord={record ? {id: record.id, data: record.data as SaleAgreementData} : undefined} /> : <DocumentForm key={record?.id || selected} initial={record ? record.data as DocumentDraft : emptyDocument(t)} initialId={record?.id} />}
  </div>
  return <div>
    <h4>Hangi belgeyi hazırlamak istiyorsunuz?</h4><p className="text-muted">Belgeyi seçin, soruları yanıtlayın; New World logolu PDF’niz hazır olsun.</p>
    {error && <Alert variant="danger">{error}</Alert>}
    <Row className="g-3 mb-3"><Col md={8}><Form.Control aria-label="Belge ara" placeholder="Sözleşme veya belge ara…" value={query} onChange={e => setQuery(e.target.value)} /></Col><Col md={4}><Form.Select aria-label="Kategori" value={category} onChange={e => setCategory(e.target.value)}>{['Tümü', ...new Set(DOCUMENT_CATALOG.map(t => t.category))].map(c => <option key={c}>{c}</option>)}</Form.Select></Col></Row>
    <Row className="g-3">{DOCUMENT_CATALOG.filter(t => (category === 'Tümü' || category === t.category) && `${t.title} ${t.description}`.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))).map(t => <Col md={6} xl={4} key={t.id}><Card className="h-100"><Card.Body className="d-flex flex-column"><div><Badge bg="light" text="dark">{t.category}</Badge></div><h5 className="mt-3">{t.title}</h5><p className="text-muted flex-grow-1">{t.description}</p>{t.mode === 'valuation' ? <a className="btn btn-outline-primary" href="/panel/ekspertiz/ozel">Ekspertiz formunu aç</a> : <Button variant="outline-primary" onClick={() => {setRecord(null);setSelected(t.id)}}>Bu belgeyi hazırla</Button>}</Card.Body></Card></Col>)}</Row>
    <Card className="mt-4"><Card.Body><h5>Kayıtlı belgeler</h5>{!items.length && <p className="text-muted">Henüz kayıtlı belge yok.</p>}{items.map(item => <div key={item.id} className="d-flex justify-content-between align-items-center gap-3 border-bottom py-3"><div><strong>{item.title}</strong><div className="text-muted small">{getDocumentTemplate(item.templateId)?.title} · {new Date(item.updatedAt).toLocaleString('tr-TR')}</div></div><Button size="sm" variant="outline-primary" onClick={() => open(item)}>Aç / düzenle</Button></div>)}</Card.Body></Card>
    <details className="mt-3 text-muted"><summary>Şablonlar ve kaynaklar</summary><p>Eski ekrandaki 20 belge türü, satış/takas ve 9 ek belgeyle tamamlandı. Ekspertiz mevcut modülde açılır. Metinler doldurulabilir örnek taslaklardır; işleminize göre gözden geçirin.</p>{DOCUMENT_SOURCES.map(s => <div key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></div>)}</details>
  </div>
}

function DocumentForm({initial, initialId}: {initial: DocumentDraft; initialId?: string}) {
  const [data, setData] = useState(initial), [id, setId] = useState(initialId)
  const [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('')
  const t = getDocumentTemplate(data.templateId)!
  const plan = t.id === 'ozel_senet' ? installmentPlan(data.answers.total || '', data.answers.months) : null
  const answer = (key: string, value: string) => change({ answers: t.id === 'ozel_senet' ? syncNoteAmounts(data.answers, key, value) : { ...data.answers, [key]: value } })
  const change = (patch: Partial<DocumentDraft>) => {setData(d => ({...d, ...patch}));setDirty(true);setMessage('')}
  useEffect(() => {const warn = (e: BeforeUnloadEvent) => {if(dirty){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',warn);return () => window.removeEventListener('beforeunload',warn)},[dirty])
  async function save(pdf: boolean) {
    setError('');setMessage('')
    try {
      const payload = parseDocumentDraft(data,pdf);setBusy(true)
      const r = await fetch(id ? `${api}/${id}` : api,{method:id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
      const result=await r.json();if(!r.ok)throw new Error(result.error);setId(result.id);setDirty(false);setMessage('Belge kaydedildi.')
      if(pdf){const response=await fetch(`${api}/${result.id}?format=pdf`);if(!response.ok)throw new Error((await response.json()).error);const url=URL.createObjectURL(await response.blob());const a=document.createElement('a');a.href=url;a.download=`new-world-${data.templateId}-${data.date}.pdf`;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);setMessage('Belge kaydedildi ve PDF indirildi.')}
    }catch(e){setError(e instanceof Error?e.message:'İşlem tamamlanamadı.')}finally{setBusy(false)}
  }
  return <div><h4>{t.title}</h4>{error&&<Alert variant="danger">{error}</Alert>}{message&&<Alert variant="success">{message}</Alert>}<fieldset disabled={busy}>
    <Card className="mb-3"><Card.Body><Row className="g-3"><Col md={8}><Form.Label htmlFor="doc-title">Kayıt adı *</Form.Label><Form.Control id="doc-title" value={data.title} maxLength={160} onChange={e=>change({title:e.target.value})}/></Col><Col md={4}><Form.Label htmlFor="doc-date">Düzenleme tarihi *</Form.Label><Form.Control id="doc-date" type="date" value={data.date} onChange={e=>change({date:e.target.value})}/></Col></Row></Card.Body></Card>
    {t.parties.map((role,i)=><Card className="mb-3" key={role}><Card.Header className="d-flex justify-content-between align-items-center"><span>{role}</span><CustomerPicker onSelect={party=>change({parties:data.parties.map((p,n)=>n===i?party:p)})}/></Card.Header><Card.Body><Row className="g-3">{(['name','tc','address'] as const).map(key=><Col md={key==='address'?12:6} key={key}><Form.Label htmlFor={`party-${i}-${key}`}>{key==='name'?'Ad soyad / unvan':key==='tc'?'T.C. kimlik / vergi numarası':'Adres ve iletişim'}</Form.Label><Form.Control id={`party-${i}-${key}`} value={data.parties[i][key]} maxLength={key==='tc'?11:key==='name'?120:500} onChange={e=>change({parties:data.parties.map((p,n)=>n===i?{...p,[key]:key==='tc'?e.target.value.replace(/\D/g,''):e.target.value}:p)})}/></Col>)}</Row></Card.Body></Card>)}
    <Card className="mb-3"><Card.Body><Form.Label htmlFor="doc-property">Taşınmaz / işlem bilgileri *</Form.Label><Form.Control id="doc-property" as="textarea" rows={3} maxLength={2400} placeholder="İl, ilçe, mahalle, adres, ada, parsel, bağımsız bölüm; taşınmazla ilgili değilse işlem açıklaması" value={data.property} onChange={e=>change({property:e.target.value})}/><Row className="g-3 mt-1">{t.fields.map(f=><Col md={f.type==='textarea'?12:6} key={f.key}><Form.Label htmlFor={`answer-${f.key}`}>{f.label}{f.required?' *':''}</Form.Label>{f.type==='number' && !['months','area'].includes(f.key)?<AmountInput id={`answer-${f.key}`} value={data.answers[f.key]||''} onChange={value=>answer(f.key, value)}/> : <Form.Control id={`answer-${f.key}`} as={f.type==='textarea'?'textarea':'input'} type={f.type==='textarea'?'text':f.type||'text'} {...(f.type==='textarea'?{rows:3}:{})} min={f.type==='number'?0:undefined} step={f.type==='number'?'0.01':undefined} value={data.answers[f.key]||''} onChange={e=>answer(f.key, e.target.value)}/>}</Col>)}</Row></Card.Body></Card>
    {plan && <Alert variant="info">Toplam: {plan.total.toLocaleString('tr-TR', {minimumFractionDigits: 2})} TL · {plan.count} taksit · Taksit: {plan.regular.toLocaleString('tr-TR', {minimumFractionDigits: 2})} TL{plan.last !== plan.regular && <> · Son taksit: {plan.last.toLocaleString('tr-TR', {minimumFractionDigits: 2})} TL (kuruş farkı)</>}<div className="small mt-1">Bu belge toplam bedel için tek senettir. Ayrı vadeli taksit planı için Ödeme Planı Protokolü kullanılabilir.</div></Alert>}
    <Card className="mb-3"><Card.Header>Metin önizlemesi</Card.Header><Card.Body>{data.body ? <><Alert variant="info">Metni elle düzenliyorsunuz. Sorulardaki değişiklikler bu metne otomatik aktarılmaz.</Alert><Form.Control aria-label="Özel sözleşme metni" as="textarea" rows={16} maxLength={12000} value={data.body} onChange={e=>change({body:e.target.value})}/><Button className="mt-2" variant="outline-secondary" onClick={()=>{if(window.confirm('Elle düzenlenen metin silinip sorulardan yeniden oluşturulsun mu?'))change({body:''})}}>Otomatik metne dön</Button></> : <><div style={{whiteSpace:'pre-wrap',lineHeight:1.8}}>{documentBody(data)}</div><Button className="mt-3" variant="outline-secondary" onClick={()=>change({body:documentBody(data)})}>Metni özelleştir</Button></>}</Card.Body></Card>
    <div className="d-flex gap-2 align-items-center mb-3"><Button onClick={()=>save(true)}>{busy?'İşleniyor…':'Kaydet ve PDF indir'}</Button><Button variant="outline-primary" onClick={()=>save(false)}>Taslağı kaydet</Button>{dirty&&<span className="text-muted">Kaydedilmemiş değişiklikler var</span>}</div></fieldset></div>
}
