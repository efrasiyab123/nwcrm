'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Badge, Button, Card, Col, Form, Modal, Row, Table } from 'react-bootstrap'

type TabKey = 'ACTIVE' | 'MISSING' | 'COMPLETED' | 'ARCHIVE'

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Taslak',
  COLLECTING: 'Toplanıyor',
  SIGNED: 'İmzalandı',
  NOTARY: 'Noterde',
  COMPLETED: 'Tamamlandı',
  ON_HOLD: 'Askıda',
  ARCHIVED: 'Arşiv',
}

const CONTRACT_LABEL: Record<string, string> = {
  KAT_KARSILIGI: 'Kat karşılığı',
  OZEL_TAAHHUT: 'Özel taahhüt',
}

const POWER_LABEL: Record<string, string> = {
  HAS: 'Var',
  NONE: 'Yok',
  EXPIRED: 'Süresi doldu',
  UNKNOWN: 'Belirsiz',
}

const INVOICE_LABEL: Record<string, string> = {
  PENDING: 'Bekliyor',
  READY: 'Hazır',
  ISSUED: 'Kesildi',
}

const DOC_CATEGORIES = [
  { value: 'CONTRACT_DRAFT', label: 'Sözleşme (Taslak)' },
  { value: 'CONTRACT_SIGNED', label: 'Sözleşme (İmzalı)' },
  { value: 'POWER_OF_ATTORNEY', label: 'Vekaletname' },
  { value: 'EXPENSE_VOUCHER', label: 'Gider pusulası' },
  { value: 'LAND_INVOICE', label: 'Arsa faturası' },
  { value: 'OTHER', label: 'Diğer' },
]

function dateText(v?: string | Date | null) {
  if (!v) return '—'
  return new Date(v).toLocaleDateString('tr-TR')
}

function dtText(v?: string | Date | null) {
  if (!v) return '—'
  return new Date(v).toLocaleString('tr-TR')
}

function badgeByStatus(s?: string) {
  if (s === 'COMPLETED') return 'success'
  if (s === 'ON_HOLD' || s === 'ARCHIVED') return 'secondary'
  if (s === 'NOTARY') return 'warning'
  return 'primary'
}

type ViewPreset = {
  mode?: 'ONGOING' | 'PROGRESS' | 'LICENSE' | 'REGISTRY'
  tab?: TabKey
  contractType?: string
  status?: string
  power?: string
  invoice?: string
  scope?: string
  dateField?: string
}

export default function RuhsatProjeView({ preset }: { preset?: ViewPreset }) {
  const mode = preset?.mode || 'ONGOING'
  const isOngoing = mode === 'ONGOING'
  const isProgress = mode === 'PROGRESS'
  const isLicense = mode === 'LICENSE'
  const isRegistry = mode === 'REGISTRY'
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const tab = (searchParams.get('tab') || preset?.tab || 'ACTIVE').toUpperCase() as TabKey
  const activeTab: TabKey = ['ACTIVE', 'MISSING', 'COMPLETED', 'ARCHIVE'].includes(tab) ? tab : 'ACTIVE'
  const q = searchParams.get('q') || ''
  const contractType = searchParams.get('contractType') || preset?.contractType || ''
  const status = searchParams.get('status') || preset?.status || ''
  const power = searchParams.get('power') || preset?.power || ''
  const invoice = searchParams.get('invoice') || preset?.invoice || ''
  const scope = searchParams.get('scope') || preset?.scope || ''
  const from = searchParams.get('from') || ''
  const to = searchParams.get('to') || ''
  const dateField = searchParams.get('dateField') || preset?.dateField || 'OPENED'
  const offset = Math.max(0, Number(searchParams.get('offset') || 0))
  const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit') || 25)))

  const [qInput, setQInput] = useState(q)
  const [summary, setSummary] = useState<any>(null)
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<any | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const [properties, setProperties] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [caris, setCaris] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])

  const [showCreate, setShowCreate] = useState(false)
  const [showContract, setShowContract] = useState(false)
  const [showVekalet, setShowVekalet] = useState(false)
  const [showInvoice, setShowInvoice] = useState(false)
  const [showEvent, setShowEvent] = useState(false)
  const [showFinance, setShowFinance] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [docCategory, setDocCategory] = useState('OTHER')
  const [docNote, setDocNote] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)

  const [createForm, setCreateForm] = useState({
    projectName: '',
    scope: 'portfolio',
    propertyId: '',
    parcelInfo: '',
    ownerCustomerId: '',
    contractorCariId: '',
    contractorName: '',
    contractType: 'KAT_KARSILIGI',
    responsibleName: '',
    note: '',
  })

  const [contractForm, setContractForm] = useState({
    contractType: 'KAT_KARSILIGI',
    contractDate: '',
    status: 'DRAFT',
    note: '',
    file: null as File | null,
  })

  const [vekaletForm, setVekaletForm] = useState({
    veren: '',
    alan: '',
    noterTarih: '',
    validity: '',
    status: 'HAS',
    note: '',
    file: null as File | null,
  })

  const [invoiceForm, setInvoiceForm] = useState({
    tip: 'EXPENSE_VOUCHER',
    tarih: '',
    tutar: '',
    status: 'PENDING',
    note: '',
    file: null as File | null,
  })

  const [eventForm, setEventForm] = useState({
    eventType: 'STATUS_CHANGED',
    actor: '',
    date: '',
    note: '',
  })

  const [financeForm, setFinanceForm] = useState({
    shareOwnerPct: '',
    shareContractorPct: '',
    independentSectionCount: '',
    paymentNotes: '',
  })

  const setUrl = (updates: Record<string, string | null>, resetOffset = false) => {
    const next = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([k, v]) => {
      if (!v) next.delete(k)
      else next.set(k, v)
    })
    if (resetOffset) next.set('offset', '0')
    if (!next.get('limit')) next.set('limit', String(limit))
    router.replace(`${pathname}?${next.toString()}`)
  }

  const pageInfo = useMemo(() => ({
    page: Math.floor(offset / limit) + 1,
    totalPages: Math.max(1, Math.ceil((total || 0) / limit)),
  }), [offset, limit, total])

  const fetchList = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/ruhsat/proje?${searchParams.toString()}`)
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Liste alınamadı')
      setSummary(data.summary || null)
      setList(Array.isArray(data.list) ? data.list : [])
      setTotal(Number(data.total || 0))
      if (selectedId && !data.list?.some((x: any) => x.id === selectedId)) setSelectedId(null)
    } finally {
      setLoading(false)
    }
  }

  const fetchDetail = async (id: string) => {
    setDetailLoading(true)
    try {
      const res = await fetch(`/api/ruhsat/proje/${id}`)
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Detay alınamadı')
      setDetail(data)
      setFinanceForm({
        shareOwnerPct: data?.finans?.arsaSahibiPay != null ? String(data.finans.arsaSahibiPay) : '',
        shareContractorPct: data?.finans?.muteahhitPay != null ? String(data.finans.muteahhitPay) : '',
        independentSectionCount: data?.finans?.bagimsizBolumSayisi != null ? String(data.finans.bagimsizBolumSayisi) : '',
        paymentNotes: data?.finans?.odemeNotlari || '',
      })
      setContractForm((s) => ({
        ...s,
        contractType: data?.sozlesmeTuru || s.contractType,
        status: data?.durum || s.status,
        contractDate: data?.sozlesmeTarihi ? new Date(data.sozlesmeTarihi).toISOString().slice(0, 10) : '',
      }))
      setVekaletForm((s) => ({ ...s, status: data?.vekaletDurumu || s.status }))
      setInvoiceForm((s) => ({ ...s, status: data?.faturaDurumu || s.status }))
    } finally {
      setDetailLoading(false)
    }
  }

  const fetchStatic = async () => {
    const [pRes, cRes, cariRes, uRes] = await Promise.all([
      fetch('/api/properties'),
      fetch('/api/customers'),
      fetch('/api/finans/caris'),
      fetch('/api/users'),
    ])
    const [pData, cData, cariData, uData] = await Promise.all([pRes.json(), cRes.json(), cariRes.json(), uRes.json()])
    setProperties(Array.isArray(pData) ? pData : [])
    setCustomers(Array.isArray(cData) ? cData : [])
    setCaris(Array.isArray(cariData) ? cariData : [])
    setUsers(Array.isArray(uData) ? uData : [])
  }

  useEffect(() => { setQInput(q) }, [q])
  useEffect(() => { fetchList() }, [searchParams.toString()])
  useEffect(() => { fetchStatic() }, [])
  useEffect(() => { if (selectedId) fetchDetail(selectedId); else setDetail(null) }, [selectedId])

  const groupedDocs = useMemo(() => {
    const map: Record<string, any[]> = {}
    for (const d of detail?.belgeler || []) {
      if (!map[d.kategori]) map[d.kategori] = []
      map[d.kategori].push(d)
    }
    return map
  }, [detail])

  const createProject = async () => {
    if (!createForm.projectName.trim()) return window.alert('Proje adı zorunlu')
    if (!createForm.contractType) return window.alert('Sözleşme türü seçiniz')
    setSaving(true)
    try {
      const res = await fetch('/api/ruhsat/proje', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Kayıt açılamadı')
      setShowCreate(false)
      setSelectedId(data.id)
      await fetchList()
    } catch (err: any) {
      window.alert(err?.message || 'Kayıt açılamadı')
    } finally {
      setSaving(false)
    }
  }

  const runAction = async (action: string, payload: Record<string, unknown> = {}) => {
    if (!selectedId) return
    setSaving(true)
    try {
      const res = await fetch(`/api/ruhsat/proje/${selectedId}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'İşlem başarısız')
      await Promise.all([fetchList(), fetchDetail(selectedId)])
      setShowContract(false)
      setShowVekalet(false)
      setShowInvoice(false)
      setShowEvent(false)
      setShowFinance(false)
    } catch (err: any) {
      window.alert(err?.message || 'İşlem başarısız')
    } finally {
      setSaving(false)
    }
  }

  const uploadDoc = async (category?: string, file?: File | null, note?: string, actor?: string) => {
    if (!selectedId) return
    const f = file || docFile
    if (!f) return window.alert('Dosya seçiniz')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', f)
      fd.append('category', category || docCategory)
      if (note || docNote) fd.append('note', note || docNote)
      if (actor) fd.append('actor', actor)
      const res = await fetch(`/api/ruhsat/proje/${selectedId}/documents`, { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Belge yüklenemedi')
      setDocFile(null)
      setDocNote('')
      await Promise.all([fetchList(), fetchDetail(selectedId)])
    } catch (err: any) {
      window.alert(err?.message || 'Belge yüklenemedi')
    } finally {
      setUploading(false)
    }
  }

  const submitContract = async () => {
    await runAction('SET_STATUS', { status: contractForm.status, note: contractForm.note })
    if (selectedId) {
      await fetch(`/api/ruhsat/proje/${selectedId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractType: contractForm.contractType,
          contractDate: contractForm.contractDate || null,
          status: contractForm.status,
        }),
      })
      if (contractForm.file) await uploadDoc(contractForm.status === 'SIGNED' ? 'CONTRACT_SIGNED' : 'CONTRACT_DRAFT', contractForm.file, contractForm.note)
      await Promise.all([fetchList(), fetchDetail(selectedId)])
    }
    setShowContract(false)
  }

  const submitVekalet = async () => {
    await runAction('SET_VEKALET', {
      powerOfAttorneyStatus: vekaletForm.status,
      actorName: vekaletForm.alan,
      note: `${vekaletForm.note}${vekaletForm.noterTarih ? ` | Noter: ${vekaletForm.noterTarih}` : ''}${vekaletForm.validity ? ` | Geçerlilik: ${vekaletForm.validity}` : ''}`,
    })
    if (vekaletForm.file) await uploadDoc('POWER_OF_ATTORNEY', vekaletForm.file, vekaletForm.note, vekaletForm.alan || vekaletForm.veren)
    setShowVekalet(false)
  }

  const submitInvoice = async () => {
    await runAction('SET_INVOICE_STATUS', {
      invoiceVoucherStatus: invoiceForm.status,
      note: `${invoiceForm.note}${invoiceForm.tarih ? ` | Tarih: ${invoiceForm.tarih}` : ''}${invoiceForm.tutar ? ` | Tutar: ${invoiceForm.tutar}` : ''}`,
    })
    if (invoiceForm.file) await uploadDoc(invoiceForm.tip, invoiceForm.file, invoiceForm.note)
    setShowInvoice(false)
  }

  const cardClick = (k: string) => {
    if (k === 'active') return setUrl({ tab: 'ACTIVE' }, true)
    if (k === 'waiting') return setUrl({ status: 'DRAFT' }, true)
    if (k === 'poa') return setUrl({ power: 'UNKNOWN' }, true)
    if (k === 'invoice') return setUrl({ invoice: 'PENDING' }, true)
    if (k === 'notary') return setUrl({ status: 'NOTARY' }, true)
    if (k === 'month') return setUrl({ from: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10), dateField: 'OPENED' }, true)
  }

  const descriptionText = isProgress
    ? 'İLERLEME & ŞANTİYE — Sahadaki ilerleme, eksik belge ve timeline odaklı takip ekranı.'
    : isLicense
      ? 'RUHSAT & İSKAN — Sözleşme, vekalet, noter ve mali belge adımlarının ruhsat odaklı yönetim ekranı.'
      : isRegistry
        ? 'KAT İRTİFAKI & TESCİL — Tamamlanan veya tescile yaklaşan proje dosyalarının kapanış odaklı ekranı.'
        : 'DEVAM EDEN PROJELER — Yapı ruhsatı öncesi kat karşılığı veya özel taahhüt inşaat projelerinde sözleşme, vekaletname ve mali belge bazında operasyon takibi.'

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="small text-muted mb-3">{descriptionText}</p>
          <Row className="g-2 mb-3">
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('active')} className="bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Aktif Proje</div><div className="fw-bold">{summary?.aktifProje ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('waiting')} className="bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Sözleşme Bekleyen</div><div className="fw-bold">{summary?.sozlesmeBekleyen ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('poa')} className="bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Vekalet Eksik</div><div className="fw-bold">{summary?.vekaletEksik ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('invoice')} className="bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Fatura/Pusula Bekleyen</div><div className="fw-bold">{summary?.faturaBekleyen ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('notary')} className="bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Noter Bekleyen</div><div className="fw-bold">{summary?.noterBekleyen ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('month')} className="bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Bu Ay Açılan</div><div className="fw-bold">{summary?.buAyAcilan ?? 0}</div></Card.Body></Card></Col>
          </Row>

          <div className="d-flex gap-2 flex-wrap mb-3">
            <Button size="sm" variant={activeTab === 'ACTIVE' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'ACTIVE' }, true)}>Aktif Dosyalar</Button>
            <Button size="sm" variant={activeTab === 'MISSING' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'MISSING' }, true)}>Eksik Belgeler</Button>
            <Button size="sm" variant={activeTab === 'COMPLETED' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'COMPLETED' }, true)}>Tamamlanan</Button>
            <Button size="sm" variant={activeTab === 'ARCHIVE' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'ARCHIVE' }, true)}>Arşiv</Button>
            {isOngoing && <Button size="sm" className="ms-auto" onClick={() => setShowCreate(true)}>+ Yeni Proje Dosyası</Button>}
          </div>

          <Row className="g-2 align-items-end">
            <Col md={3}><Form.Label className="small">Arama</Form.Label><Form.Control size="sm" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Proje, arsa sahibi, müteahhit, ada-parsel..." /></Col>
            <Col md={2}><Form.Label className="small">Sözleşme Türü</Form.Label><Form.Select size="sm" value={contractType} onChange={(e) => setUrl({ contractType: e.target.value || null }, true)}><option value="">Tümü</option><option value="KAT_KARSILIGI">Kat karşılığı</option><option value="OZEL_TAAHHUT">Özel taahhüt</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Durum</Form.Label><Form.Select size="sm" value={status} onChange={(e) => setUrl({ status: e.target.value || null }, true)}><option value="">Tümü</option><option value="DRAFT">Taslak</option><option value="COLLECTING">Toplanıyor</option><option value="SIGNED">İmzalandı</option><option value="NOTARY">Noterde</option><option value="COMPLETED">Tamamlandı</option><option value="ON_HOLD">Askıda</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Vekalet</Form.Label><Form.Select size="sm" value={power} onChange={(e) => setUrl({ power: e.target.value || null }, true)}><option value="">Tümü</option><option value="HAS">Var</option><option value="NONE">Yok</option><option value="EXPIRED">Süresi doldu</option><option value="UNKNOWN">Belirsiz</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Fatura/Pusula</Form.Label><Form.Select size="sm" value={invoice} onChange={(e) => setUrl({ invoice: e.target.value || null }, true)}><option value="">Tümü</option><option value="PENDING">Bekliyor</option><option value="READY">Hazır</option><option value="ISSUED">Kesildi</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Kapsam</Form.Label><Form.Select size="sm" value={scope} onChange={(e) => setUrl({ scope: e.target.value || null }, true)}><option value="">Tümü</option><option value="portfolio">Portföy</option><option value="customer">Müşteri</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Tarih Alanı</Form.Label><Form.Select size="sm" value={dateField} onChange={(e) => setUrl({ dateField: e.target.value || null }, true)}><option value="OPENED">Dosya Açılış</option><option value="CONTRACT">Sözleşme Tarihi</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Başlangıç</Form.Label><Form.Control size="sm" type="date" value={from} onChange={(e) => setUrl({ from: e.target.value || null }, true)} /></Col>
            <Col md={2}><Form.Label className="small">Bitiş</Form.Label><Form.Control size="sm" type="date" value={to} onChange={(e) => setUrl({ to: e.target.value || null }, true)} /></Col>
            <Col md="auto"><div className="d-flex gap-1"><Button size="sm" onClick={() => setUrl({ q: qInput || null }, true)}>Uygula</Button><Button size="sm" variant="outline-secondary" onClick={() => { setQInput(''); setUrl({ q: null, contractType: null, status: null, power: null, invoice: null, scope: null, from: null, to: null, dateField: null }, true) }}>Temizle</Button></div></Col>
          </Row>
        </Card.Body>
      </Card>

      <Row className="g-3">
        <Col lg={8}>
          <Card>
            <Card.Body className="p-0">
              {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
              {!loading && (
                <div className="table-responsive">
                  <Table size="sm" className="mb-0">
                    <thead>
                      <tr>
                        <th>Proje Adı</th><th>Kapsam</th><th>Arsa Sahibi</th><th>Müteahhit</th><th>Sözleşme Türü</th><th>Sözleşme Durumu</th><th>Sözleşme Tarihi</th><th>Vekalet</th><th>Fatura/Pusula</th><th>Eksik Belge</th><th>Son Güncelleme</th><th>Sorumlu</th><th>Aksiyon</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.length === 0 && <tr><td colSpan={13} className="text-muted p-3">Kayıt yok.</td></tr>}
                      {list.map((r: any) => (
                        <tr key={r.id} role="button" className={selectedId === r.id ? 'table-active' : ''} onClick={() => setSelectedId(r.id)}>
                          <td>{r.projeAdi}</td>
                          <td><Badge bg={r.kapsam === 'portfolio' ? 'primary' : 'secondary'}>{r.kapsam === 'portfolio' ? 'Portföy' : 'Müşteri'}</Badge></td>
                          <td>{r.arsaSahibi}</td>
                          <td>{r.muteahhit}</td>
                          <td>{CONTRACT_LABEL[r.sozlesmeTuru] || r.sozlesmeTuru}</td>
                          <td><Badge bg={badgeByStatus(r.sozlesmeDurumu)}>{STATUS_LABEL[r.sozlesmeDurumu] || r.sozlesmeDurumu}</Badge></td>
                          <td>{dateText(r.sozlesmeTarihi)}</td>
                          <td>{POWER_LABEL[r.vekaletDurumu] || r.vekaletDurumu}</td>
                          <td>{INVOICE_LABEL[r.faturaDurumu] || r.faturaDurumu}</td>
                          <td><Badge bg={r.eksikBelgeSayisi > 0 ? 'danger' : 'success'}>{r.eksikBelgeSayisi}</Badge></td>
                          <td>{dateText(r.sonGuncelleme)}</td>
                          <td>{r.sorumlu}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="d-flex gap-1 flex-wrap">
                              {(isOngoing || isLicense || isRegistry) && (
                                <Button size="sm" variant="outline-primary" onClick={() => { setSelectedId(r.id); setShowContract(true) }}>
                                  Düzenle
                                </Button>
                              )}
                              {(isOngoing || isProgress || isRegistry) && (
                                <Button size="sm" variant="outline-secondary" onClick={() => { setSelectedId(r.id); setShowEvent(true) }}>
                                  Not
                                </Button>
                              )}
                              {(isOngoing || isLicense) && (
                                <Button size="sm" variant="outline-warning" onClick={() => { setSelectedId(r.id); setShowVekalet(true) }}>
                                  Vekalet
                                </Button>
                              )}
                              {(isOngoing || isLicense) && (
                                <Button size="sm" variant="outline-info" onClick={() => { setSelectedId(r.id); setShowInvoice(true) }}>
                                  Fatura
                                </Button>
                              )}
                              {(isProgress || isRegistry) && (
                                <Button size="sm" variant="outline-success" onClick={() => { setSelectedId(r.id); setShowFinance(true) }}>
                                  Finans
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card.Body>
          </Card>
          <div className="d-flex align-items-center justify-content-between mt-2">
            <div className="small text-muted">Toplam kayıt: {total}</div>
            <div className="d-flex align-items-center gap-2">
              <Button size="sm" variant="outline-secondary" disabled={offset === 0} onClick={() => setUrl({ offset: String(Math.max(0, offset - limit)) })}>Önceki</Button>
              <span className="small text-muted">{pageInfo.page} / {pageInfo.totalPages}</span>
              <Button size="sm" variant="outline-secondary" disabled={offset + limit >= total} onClick={() => setUrl({ offset: String(offset + limit) })}>Sonraki</Button>
            </div>
          </div>
        </Col>

        <Col lg={4}>
          <Card>
            <Card.Header>Proje Detay Paneli</Card.Header>
            <Card.Body>
              {!selectedId && <p className="text-muted mb-0">Detay için listeden proje seçin.</p>}
              {selectedId && detailLoading && <p className="text-muted mb-0">Detay yükleniyor...</p>}
              {selectedId && !detailLoading && detail && (
                <div className="d-flex flex-column gap-3">
                  <Card className="border-light bg-light">
                    <Card.Body className="py-2">
                      <div className="small text-muted mb-1">Üst Özet</div>
                      <div className="small"><strong>{detail.projeAdi}</strong> <Badge bg={badgeByStatus(detail.durum)}>{STATUS_LABEL[detail.durum] || detail.durum}</Badge></div>
                      <div className="small"><strong>Kapsam:</strong> {detail.kapsam === 'portfolio' ? 'Portföy' : 'Müşteri'}</div>
                      <div className="small"><strong>Ada/Parsel:</strong> {detail.adaParsel || '—'}</div>
                      <div className="small"><strong>Arsa Sahibi:</strong> {detail.arsaSahibi?.adSoyad || '—'}</div>
                      <div className="small"><strong>Müteahhit:</strong> {detail.muteahhit?.name || '—'}</div>
                      <div className="small"><strong>Sözleşme Türü:</strong> {CONTRACT_LABEL[detail.sozlesmeTuru] || detail.sozlesmeTuru}</div>
                      <div className="small"><strong>Sorumlu:</strong> {detail.sorumlu || '—'}</div>
                    </Card.Body>
                  </Card>

                  <Card className="border-light">
                    <Card.Body className="py-2">
                      <div className="d-flex align-items-center mb-2">
                        <div className="small text-muted">Belgeler</div>
                        <Button size="sm" variant="outline-primary" className="ms-auto" onClick={() => uploadDoc()}>Belge Yükle</Button>
                      </div>
                      <div className="d-flex gap-2 mb-2 flex-wrap">
                        <Form.Select size="sm" style={{ width: 190 }} value={docCategory} onChange={(e) => setDocCategory(e.target.value)}>
                          {DOC_CATEGORIES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                        </Form.Select>
                        <Form.Control size="sm" value={docNote} onChange={(e) => setDocNote(e.target.value)} placeholder="Belge notu" style={{ maxWidth: 180 }} />
                        <Form.Control size="sm" type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ maxWidth: 210 }} onChange={(e) => setDocFile((e.target as HTMLInputElement).files?.[0] || null)} />
                        <Button size="sm" disabled={uploading} onClick={() => uploadDoc()}>{uploading ? 'Yükleniyor...' : 'Yükle'}</Button>
                      </div>
                      <div className="d-flex flex-column gap-2">
                        {Object.entries(groupedDocs).map(([cat, docs]) => (
                          <div key={cat} className="border rounded p-2">
                            <div className="small text-muted mb-1">{DOC_CATEGORIES.find((d) => d.value === cat)?.label || cat}</div>
                            {(docs as any[]).map((d) => (
                              <div key={d.id} className="small d-flex justify-content-between">
                                <span>{d.dosya} ({dateText(d.uploadedAt)})</span>
                                <a href={`/api/ruhsat/proje-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a>
                              </div>
                            ))}
                          </div>
                        ))}
                        {(!detail.belgeler || detail.belgeler.length === 0) && <div className="small text-muted">Belge yok.</div>}
                      </div>
                    </Card.Body>
                  </Card>

                  <Card className="border-light">
                    <Card.Body className="py-2">
                      <div className="d-flex align-items-center mb-2">
                        <div className="small text-muted">Timeline / İşlem Geçmişi</div>
                        <Button size="sm" variant="outline-primary" className="ms-auto" onClick={() => setShowEvent(true)}>Yeni Olay Ekle</Button>
                      </div>
                      <div className="d-flex flex-column gap-2">
                        {(detail.timeline || []).map((e: any) => (
                          <div key={e.id} className="small border rounded p-2">
                            <div className="d-flex justify-content-between"><strong>{e.type}</strong><span className="text-muted">{dtText(e.date)}</span></div>
                            <div><span className="text-muted">Yapan:</span> {e.actor}</div>
                            <div>{e.note || '—'}</div>
                            {e.documentId ? <a href={`/api/ruhsat/proje-documents/${e.documentId}/download`} target="_blank" rel="noopener noreferrer">Ek dosya</a> : null}
                          </div>
                        ))}
                      </div>
                    </Card.Body>
                  </Card>

                  <Card className="border-light bg-light">
                    <Card.Body className="py-2">
                      <div className="d-flex align-items-center mb-2">
                        <div className="small text-muted">Finans / Paylaşım Özeti</div>
                        <Button size="sm" variant="outline-primary" className="ms-auto" onClick={() => setShowFinance(true)}>Düzenle</Button>
                      </div>
                      <div className="small d-flex justify-content-between"><span>Arsa sahibi pay %</span><strong>{detail.finans?.arsaSahibiPay ?? '—'}</strong></div>
                      <div className="small d-flex justify-content-between"><span>Müteahhit pay %</span><strong>{detail.finans?.muteahhitPay ?? '—'}</strong></div>
                      <div className="small d-flex justify-content-between"><span>Bağımsız bölüm</span><strong>{detail.finans?.bagimsizBolumSayisi ?? '—'}</strong></div>
                      <div className="small mt-1"><span className="text-muted">Ödeme/bedel notu:</span> {detail.finans?.odemeNotlari || '—'}</div>
                    </Card.Body>
                  </Card>

                  <Card className="border-light">
                    <Card.Body className="py-2">
                      <div className="small text-muted mb-2">Hızlı Aksiyonlar</div>
                      <div className="d-grid gap-2">
                        {(isOngoing || isLicense || isRegistry) && (
                          <Button size="sm" variant="outline-primary" onClick={() => setShowContract(true)}>
                            Sözleşme Yükle/Güncelle
                          </Button>
                        )}
                        {(isOngoing || isLicense) && (
                          <Button size="sm" variant="outline-warning" onClick={() => setShowVekalet(true)}>
                            Vekalet Ekle
                          </Button>
                        )}
                        {(isOngoing || isLicense) && (
                          <Button size="sm" variant="outline-info" onClick={() => setShowInvoice(true)}>
                            Gider Pusulası / Arsa Faturası
                          </Button>
                        )}
                        {(isOngoing || isProgress || isRegistry) && (
                          <Button size="sm" variant="outline-secondary" onClick={() => setShowEvent(true)}>
                            Timeline Notu Ekle
                          </Button>
                        )}
                        {(isOngoing || isProgress || isRegistry) && (
                          <Button size="sm" variant="outline-dark" onClick={() => setShowFinance(true)}>
                            Finans / Paylaşım Düzenle
                          </Button>
                        )}
                        {(isOngoing || isRegistry) && (
                          <Button size="sm" variant="outline-success" onClick={() => runAction('SET_STATUS', { status: 'COMPLETED' })}>
                            Durumu Tamamlandı Yap
                          </Button>
                        )}
                      </div>
                    </Card.Body>
                  </Card>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Modal show={showCreate} onHide={() => setShowCreate(false)} size="lg" scrollable>
        <Modal.Header closeButton><Modal.Title>Yeni Proje Dosyası</Modal.Title></Modal.Header>
        <Modal.Body>
          <Row className="g-2">
            <Col md={6}><Form.Label>Proje adı *</Form.Label><Form.Control value={createForm.projectName} onChange={(e) => setCreateForm((s) => ({ ...s, projectName: e.target.value }))} /></Col>
            <Col md={6}><Form.Label>Kapsam</Form.Label><Form.Select value={createForm.scope} onChange={(e) => setCreateForm((s) => ({ ...s, scope: e.target.value }))}><option value="portfolio">Portföy projesi</option><option value="customer">Müşteri projesi</option></Form.Select></Col>
            <Col md={6}><Form.Label>Arsa sahibi</Form.Label><Form.Select value={createForm.ownerCustomerId} onChange={(e) => setCreateForm((s) => ({ ...s, ownerCustomerId: e.target.value }))}><option value="">Seçiniz</option>{customers.map((c: any) => <option key={c.id} value={c.id}>{c.adSoyad}</option>)}</Form.Select></Col>
            <Col md={6}><Form.Label>Müteahhit</Form.Label><Form.Select value={createForm.contractorCariId} onChange={(e) => setCreateForm((s) => ({ ...s, contractorCariId: e.target.value }))}><option value="">Seçiniz</option>{caris.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select></Col>
            <Col md={6}><Form.Label>Müteahhit (Yeni)</Form.Label><Form.Control value={createForm.contractorName} onChange={(e) => setCreateForm((s) => ({ ...s, contractorName: e.target.value }))} placeholder="Listede yoksa girin" /></Col>
            <Col md={6}><Form.Label>Taşınmaz</Form.Label><Form.Select value={createForm.propertyId} onChange={(e) => setCreateForm((s) => ({ ...s, propertyId: e.target.value }))}><option value="">Seçiniz</option>{properties.map((p: any) => <option key={p.id} value={p.id}>{p.title}</option>)}</Form.Select></Col>
            <Col md={6}><Form.Label>Ada/Parsel</Form.Label><Form.Control value={createForm.parcelInfo} onChange={(e) => setCreateForm((s) => ({ ...s, parcelInfo: e.target.value }))} /></Col>
            <Col md={6}><Form.Label>Sözleşme türü</Form.Label><Form.Select value={createForm.contractType} onChange={(e) => setCreateForm((s) => ({ ...s, contractType: e.target.value }))}><option value="KAT_KARSILIGI">Kat karşılığı</option><option value="OZEL_TAAHHUT">Özel taahhüt</option></Form.Select></Col>
            <Col md={6}><Form.Label>Sorumlu kişi</Form.Label><Form.Select value={createForm.responsibleName} onChange={(e) => setCreateForm((s) => ({ ...s, responsibleName: e.target.value }))}><option value="">Seçiniz</option>{users.map((u: any) => <option key={u.id} value={`${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email}>{`${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email}</option>)}</Form.Select></Col>
            <Col md={12}><Form.Label>Not</Form.Label><Form.Control as="textarea" rows={3} value={createForm.note} onChange={(e) => setCreateForm((s) => ({ ...s, note: e.target.value }))} /></Col>
          </Row>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowCreate(false)}>Vazgeç</Button><Button disabled={saving} onClick={createProject}>Kaydet</Button></Modal.Footer>
      </Modal>

      <Modal show={showContract} onHide={() => setShowContract(false)}>
        <Modal.Header closeButton><Modal.Title>Sözleşme Ekle/Güncelle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2"><Form.Label>Sözleşme türü</Form.Label><Form.Select value={contractForm.contractType} onChange={(e) => setContractForm((s) => ({ ...s, contractType: e.target.value }))}><option value="KAT_KARSILIGI">Kat karşılığı</option><option value="OZEL_TAAHHUT">Özel taahhüt</option></Form.Select></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Sözleşme tarihi</Form.Label><Form.Control type="date" value={contractForm.contractDate} onChange={(e) => setContractForm((s) => ({ ...s, contractDate: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Durum</Form.Label><Form.Select value={contractForm.status} onChange={(e) => setContractForm((s) => ({ ...s, status: e.target.value }))}><option value="DRAFT">Taslak</option><option value="SIGNED">İmzalı</option><option value="NOTARY">Noterde</option></Form.Select></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Dosya</Form.Label><Form.Control type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setContractForm((s) => ({ ...s, file: (e.target as HTMLInputElement).files?.[0] || null }))} /></Form.Group>
          <Form.Group><Form.Label>Not</Form.Label><Form.Control as="textarea" rows={3} value={contractForm.note} onChange={(e) => setContractForm((s) => ({ ...s, note: e.target.value }))} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowContract(false)}>Vazgeç</Button><Button disabled={saving || uploading} onClick={submitContract}>Kaydet</Button></Modal.Footer>
      </Modal>

      <Modal show={showVekalet} onHide={() => setShowVekalet(false)}>
        <Modal.Header closeButton><Modal.Title>Vekaletname Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2"><Form.Label>Veren kişi</Form.Label><Form.Control value={vekaletForm.veren} onChange={(e) => setVekaletForm((s) => ({ ...s, veren: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Alan kişi/kurum</Form.Label><Form.Control value={vekaletForm.alan} onChange={(e) => setVekaletForm((s) => ({ ...s, alan: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Noter tarihi</Form.Label><Form.Control type="date" value={vekaletForm.noterTarih} onChange={(e) => setVekaletForm((s) => ({ ...s, noterTarih: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Geçerlilik süresi</Form.Label><Form.Control value={vekaletForm.validity} onChange={(e) => setVekaletForm((s) => ({ ...s, validity: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Vekalet durumu</Form.Label><Form.Select value={vekaletForm.status} onChange={(e) => setVekaletForm((s) => ({ ...s, status: e.target.value }))}><option value="HAS">Var</option><option value="NONE">Yok</option><option value="EXPIRED">Süresi doldu</option></Form.Select></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Dosya</Form.Label><Form.Control type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setVekaletForm((s) => ({ ...s, file: (e.target as HTMLInputElement).files?.[0] || null }))} /></Form.Group>
          <Form.Group><Form.Label>Not</Form.Label><Form.Control as="textarea" rows={3} value={vekaletForm.note} onChange={(e) => setVekaletForm((s) => ({ ...s, note: e.target.value }))} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowVekalet(false)}>Vazgeç</Button><Button disabled={saving || uploading} onClick={submitVekalet}>Kaydet</Button></Modal.Footer>
      </Modal>

      <Modal show={showInvoice} onHide={() => setShowInvoice(false)}>
        <Modal.Header closeButton><Modal.Title>Gider Pusulası / Arsa Faturası</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2"><Form.Label>Tip</Form.Label><Form.Select value={invoiceForm.tip} onChange={(e) => setInvoiceForm((s) => ({ ...s, tip: e.target.value }))}><option value="EXPENSE_VOUCHER">Gider pusulası</option><option value="LAND_INVOICE">Arsa faturası</option></Form.Select></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Tarih</Form.Label><Form.Control type="date" value={invoiceForm.tarih} onChange={(e) => setInvoiceForm((s) => ({ ...s, tarih: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Tutar</Form.Label><Form.Control type="number" step="0.01" value={invoiceForm.tutar} onChange={(e) => setInvoiceForm((s) => ({ ...s, tutar: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Durum</Form.Label><Form.Select value={invoiceForm.status} onChange={(e) => setInvoiceForm((s) => ({ ...s, status: e.target.value }))}><option value="PENDING">Bekliyor</option><option value="READY">Hazır</option><option value="ISSUED">Kesildi</option></Form.Select></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Dosya</Form.Label><Form.Control type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setInvoiceForm((s) => ({ ...s, file: (e.target as HTMLInputElement).files?.[0] || null }))} /></Form.Group>
          <Form.Group><Form.Label>Not</Form.Label><Form.Control as="textarea" rows={3} value={invoiceForm.note} onChange={(e) => setInvoiceForm((s) => ({ ...s, note: e.target.value }))} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowInvoice(false)}>Vazgeç</Button><Button disabled={saving || uploading} onClick={submitInvoice}>Kaydet</Button></Modal.Footer>
      </Modal>

      <Modal show={showEvent} onHide={() => setShowEvent(false)}>
        <Modal.Header closeButton><Modal.Title>Yeni Olay Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2"><Form.Label>Olay tipi</Form.Label><Form.Select value={eventForm.eventType} onChange={(e) => setEventForm((s) => ({ ...s, eventType: e.target.value }))}><option value="FILE_CREATED">Dosya oluşturuldu</option><option value="CONTRACT_DRAFT_UPLOADED">Sözleşme taslağı yüklendi</option><option value="SIGNED">İmza alındı</option><option value="NOTARY_STEP">Noter işlemi</option><option value="POWER_OF_ATTORNEY_ADDED">Vekalet eklendi</option><option value="EXPENSE_VOUCHER_ADDED">Gider pusulası eklendi</option><option value="LAND_INVOICE_ISSUED">Arsa faturası kesildi</option><option value="MISSING_COMPLETED">Eksik evrak tamamlandı</option><option value="STATUS_CHANGED">Durum değişti</option></Form.Select></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Yapan kullanıcı</Form.Label><Form.Control value={eventForm.actor} onChange={(e) => setEventForm((s) => ({ ...s, actor: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Tarih</Form.Label><Form.Control type="datetime-local" value={eventForm.date} onChange={(e) => setEventForm((s) => ({ ...s, date: e.target.value }))} /></Form.Group>
          <Form.Group><Form.Label>Açıklama</Form.Label><Form.Control as="textarea" rows={3} value={eventForm.note} onChange={(e) => setEventForm((s) => ({ ...s, note: e.target.value }))} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowEvent(false)}>Vazgeç</Button><Button disabled={saving} onClick={() => runAction('ADD_EVENT', { eventType: eventForm.eventType, actorName: eventForm.actor || null, eventDate: eventForm.date || null, note: eventForm.note || null })}>Ekle</Button></Modal.Footer>
      </Modal>

      <Modal show={showFinance} onHide={() => setShowFinance(false)}>
        <Modal.Header closeButton><Modal.Title>Finans / Paylaşım Düzenle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2"><Form.Label>Arsa sahibi pay %</Form.Label><Form.Control type="number" step="0.01" value={financeForm.shareOwnerPct} onChange={(e) => setFinanceForm((s) => ({ ...s, shareOwnerPct: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Müteahhit pay %</Form.Label><Form.Control type="number" step="0.01" value={financeForm.shareContractorPct} onChange={(e) => setFinanceForm((s) => ({ ...s, shareContractorPct: e.target.value }))} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Bağımsız bölüm sayısı</Form.Label><Form.Control type="number" value={financeForm.independentSectionCount} onChange={(e) => setFinanceForm((s) => ({ ...s, independentSectionCount: e.target.value }))} /></Form.Group>
          <Form.Group><Form.Label>Ödeme/bedel notları</Form.Label><Form.Control as="textarea" rows={3} value={financeForm.paymentNotes} onChange={(e) => setFinanceForm((s) => ({ ...s, paymentNotes: e.target.value }))} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowFinance(false)}>Vazgeç</Button><Button disabled={saving} onClick={() => runAction('SET_FINANCE', { shareOwnerPct: financeForm.shareOwnerPct ? Number(financeForm.shareOwnerPct) : null, shareContractorPct: financeForm.shareContractorPct ? Number(financeForm.shareContractorPct) : null, independentSectionCount: financeForm.independentSectionCount ? Number(financeForm.independentSectionCount) : null, paymentNotes: financeForm.paymentNotes || null })}>Kaydet</Button></Modal.Footer>
      </Modal>
    </>
  )
}
