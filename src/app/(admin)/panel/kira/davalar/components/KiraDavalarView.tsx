'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Badge, Button, Card, Col, Form, Modal, Row, Table } from 'react-bootstrap'

type TabKey = 'ACTIVE' | 'RISK' | 'RESOLVED' | 'EXPENSE'

type Summary = {
  aktifDava: number
  riskliKiraci: number
  buAyAcilan: number
  yaklasanDurusma: number
  tahsilBekleyenToplam: number
  toplamHukukiMasraf: number
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  READY_FOR_NOTARY: 'Notere Hazır',
  SENT: 'Gönderildi',
  DELIVERED: 'Tebliğ Edildi',
  RETURNED: 'İade Döndü',
  LEGAL_PROCESS_STARTED: 'Hukuki Süreç Başladı',
  PAYMENT_RECEIVED: 'Tahsil Edildi',
  CLOSED: 'Kapatıldı',
}

const DOC_TYPE_OPTIONS = [
  { value: 'IHTAR_METNI', label: 'İhtar Metni' },
  { value: 'NOTER_ONAYLI', label: 'Noter Onaylı' },
  { value: 'TEBLIGAT_BELGESI', label: 'Tebligat Belgesi' },
  { value: 'TESLIM_TUTANAGI', label: 'Teslim Tutanağı' },
  { value: 'IADE_BELGESI', label: 'İade Belgesi' },
  { value: 'ODEME_DEKONTU', label: 'Ödeme Dekontu' },
  { value: 'DIGER', label: 'Diğer' },
]

function money(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n || 0)
}

function dateText(v?: string | Date | null) {
  if (!v) return '—'
  return new Date(v).toLocaleDateString('tr-TR')
}

function statusVariant(status: string) {
  if (status === 'CLOSED' || status === 'PAYMENT_RECEIVED') return 'success'
  if (status === 'LEGAL_PROCESS_STARTED') return 'danger'
  if (status === 'SENT' || status === 'DELIVERED' || status === 'RETURNED') return 'warning'
  return 'secondary'
}

export default function KiraDavalarView() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const tab = ((searchParams.get('tab') || 'ACTIVE').toUpperCase() as TabKey)
  const activeTab: TabKey = ['ACTIVE', 'RISK', 'RESOLVED', 'EXPENSE'].includes(tab) ? tab : 'ACTIVE'
  const q = searchParams.get('q') || ''
  const status = searchParams.get('status') || ''
  const caseType = searchParams.get('caseType') || ''
  const lawyerId = searchParams.get('lawyerId') || ''
  const riskMin = searchParams.get('riskMin') || '0'
  const from = searchParams.get('from') || ''
  const to = searchParams.get('to') || ''
  const offset = Math.max(0, Number(searchParams.get('offset') || 0))
  const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit') || 25)))

  const [qInput, setQInput] = useState(q)
  const [loading, setLoading] = useState(false)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detail, setDetail] = useState<any | null>(null)
  const [accounts, setAccounts] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [leases, setLeases] = useState<any[]>([])
  const [isMobilePanel, setIsMobilePanel] = useState(false)

  const [showExpense, setShowExpense] = useState(false)
  const [showCollection, setShowCollection] = useState(false)
  const [showEvent, setShowEvent] = useState(false)
  const [showClose, setShowClose] = useState(false)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [eventType, setEventType] = useState('NOT')
  const [accountId, setAccountId] = useState('')
  const [closingResult, setClosingResult] = useState('UZLASMA')
  const [closingEvicted, setClosingEvicted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [expenseTotal, setExpenseTotal] = useState(0)
  const [uploadingDoc, setUploadingDoc] = useState(false)
  const [docType, setDocType] = useState('IHTAR_METNI')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [createForm, setCreateForm] = useState({
    leaseContractId: '',
    caseType: 'ICRA',
    status: 'DRAFT',
    lawyerId: '',
    debtAmount: '',
    noticeDate: new Date().toISOString().slice(0, 10),
    nextHearingDate: '',
    note: '',
    journalNo: '',
    courtName: '',
    fileNo: '',
    deliveryMethod: '',
  })

  useEffect(() => {
    setQInput(q)
  }, [q])

  useEffect(() => {
    const onResize = () => setIsMobilePanel(window.innerWidth < 992)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const pageInfo = useMemo(() => {
    const page = Math.floor(offset / limit) + 1
    const totalPages = Math.max(1, Math.ceil((total || 0) / limit))
    return { page, totalPages }
  }, [offset, limit, total])

  const setUrl = (updates: Record<string, string | null>, resetOffset = false) => {
    const next = new URLSearchParams(searchParams.toString())
    for (const [k, v] of Object.entries(updates)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    if (resetOffset) next.set('offset', '0')
    if (!next.get('limit')) next.set('limit', String(limit))
    router.replace(`${pathname}?${next.toString()}`)
  }

  const fetchList = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/kira/davalar?${searchParams.toString()}`)
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Liste alınamadı')
      setSummary(data.summary || null)
      setList(Array.isArray(data.list) ? data.list : [])
      setTotal(Number(data.total || 0))
      setExpenseTotal(Number(data.toplam || 0))
      if (selectedId) {
        const exists = (Array.isArray(data.list) ? data.list : []).some((x: any) => x.id === selectedId || x.caseId === selectedId)
        if (!exists && activeTab !== 'EXPENSE') setSelectedId(null)
      }
    } catch {
      setList([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }

  const fetchDetail = async (id: string) => {
    setDetailLoading(true)
    try {
      const res = await fetch(`/api/kira/davalar/${id}`)
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Detay alınamadı')
      setDetail(data)
      if (!accountId && data?.defaultAccountId) setAccountId(String(data.defaultAccountId))
    } catch {
      setDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }

  const fetchStatic = async () => {
    const [accRes, usersRes, leaseRes] = await Promise.all([
      fetch('/api/finans/accounts'),
      fetch('/api/users'),
      fetch('/api/kira/kontratlar'),
    ])
    const [accData, usersData, leaseData] = await Promise.all([accRes.json(), usersRes.json(), leaseRes.json()])
    setAccounts(Array.isArray(accData) ? accData : [])
    setUsers(Array.isArray(usersData) ? usersData : [])
    setLeases(Array.isArray(leaseData) ? leaseData : [])
  }

  useEffect(() => {
    fetchList()
  }, [searchParams.toString()])

  useEffect(() => {
    fetchStatic()
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    fetchDetail(selectedId)
  }, [selectedId])

  const applySearch = () => setUrl({ q: qInput || null }, true)

  const onCardClick = (target: 'aktif' | 'risk' | 'buAy' | 'durusma' | 'tahsil' | 'masraf') => {
    if (target === 'aktif') return setUrl({ tab: 'ACTIVE', status: null }, true)
    if (target === 'risk') return setUrl({ tab: 'RISK' }, true)
    if (target === 'buAy') return setUrl({ tab: 'ACTIVE' }, true)
    if (target === 'durusma') return setUrl({ tab: 'ACTIVE' }, true)
    if (target === 'tahsil') return setUrl({ tab: 'ACTIVE' }, true)
    if (target === 'masraf') return setUrl({ tab: 'EXPENSE' }, true)
  }

  const clearFilters = () => {
    const base: Record<string, string | null> = {
      q: null,
      status: null,
      caseType: null,
      lawyerId: null,
      riskMin: null,
      from: null,
      to: null,
    }
    setQInput('')
    setUrl(base, true)
  }

  const convertRiskToCase = async (row: any) => {
    if (!window.confirm('Bu risk kaydı aktif davaya çevrilsin mi?')) return
    try {
      const res = await fetch('/api/kira/davalar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RISK_TO_CASE',
          leaseContractId: row.leaseContractId,
          caseType: row.riskSkoru > 80 ? 'TAHLIYE' : 'ICRA',
          lawyerId: lawyerId || null,
        }),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Dönüşüm başarısız')
      setUrl({ tab: 'ACTIVE' }, true)
      setSelectedId(data.id)
      fetchList()
    } catch (err: any) {
      window.alert(err?.message || 'Risk kaydı davaya çevrilemedi')
    }
  }

  const runAction = async (payload: Record<string, unknown>) => {
    if (!selectedId) return
    setSaving(true)
    try {
      const res = await fetch(`/api/kira/davalar/${selectedId}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'İşlem başarısız')
      await Promise.all([fetchList(), fetchDetail(selectedId)])
      setAmount('')
      setNote('')
      setShowExpense(false)
      setShowCollection(false)
      setShowEvent(false)
      setShowClose(false)
    } catch (err: any) {
      window.alert(err?.message || 'İşlem başarısız')
    } finally {
      setSaving(false)
    }
  }

  const uploadDocument = async () => {
    if (!selectedId) return
    if (!docFile) return window.alert('PDF dosyası seçmelisin.')
    if (docFile.type !== 'application/pdf') return window.alert('Sadece PDF yüklenebilir.')
    setUploadingDoc(true)
    try {
      const fd = new FormData()
      fd.append('file', docFile)
      fd.append('docType', docType)
      const res = await fetch(`/api/kira/noter/${selectedId}/documents`, { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'PDF yüklenemedi')
      setDocFile(null)
      await fetchDetail(selectedId)
    } catch (err: any) {
      window.alert(err?.message || 'PDF yüklenemedi')
    } finally {
      setUploadingDoc(false)
    }
  }

  const createCase = async () => {
    if (!createForm.leaseContractId) return window.alert('Sözleşme seçmelisin.')
    if (!window.confirm('Yeni dava kaydı oluşturulsun mu?')) return
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        action: 'CREATE_CASE',
        leaseContractId: createForm.leaseContractId,
        caseType: createForm.caseType,
        status: createForm.status,
        lawyerId: createForm.lawyerId || null,
        debtAmount: createForm.debtAmount ? Number(createForm.debtAmount) : null,
        noticeDate: createForm.noticeDate || null,
        nextHearingDate: createForm.nextHearingDate || null,
        note: createForm.note || null,
        journalNo: createForm.journalNo || null,
        courtName: createForm.courtName || null,
        fileNo: createForm.fileNo || null,
        deliveryMethod: createForm.deliveryMethod || null,
      }
      const res = await fetch('/api/kira/davalar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Dava oluşturulamadı')
      setShowCreate(false)
      setCreateForm({
        leaseContractId: '',
        caseType: 'ICRA',
        status: 'DRAFT',
        lawyerId: '',
        debtAmount: '',
        noticeDate: new Date().toISOString().slice(0, 10),
        nextHearingDate: '',
        note: '',
        journalNo: '',
        courtName: '',
        fileNo: '',
        deliveryMethod: '',
      })
      setUrl({ tab: 'ACTIVE' }, true)
      setSelectedId(data.id)
      await fetchList()
    } catch (err: any) {
      window.alert(err?.message || 'Dava oluşturulamadı')
    } finally {
      setSaving(false)
    }
  }

  const PanelBody = (
    <>
      {!selectedId && <p className="text-muted mb-0">Sağ panel için listeden bir kayıt seçin.</p>}
      {selectedId && detailLoading && <p className="text-muted mb-0">Detay yükleniyor...</p>}
      {selectedId && !detailLoading && !detail && <p className="text-danger mb-0">Detay alınamadı.</p>}
      {selectedId && !detailLoading && detail && (
        <div className="d-flex flex-column gap-3">
          <Card className="border-light bg-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-1">Üst Bilgi</div>
              <div className="d-flex align-items-center gap-2 flex-wrap mb-2">
                <strong>{detail.davaNo}</strong>
                <Badge bg={statusVariant(detail.durum)}>{STATUS_LABELS[detail.durum] || detail.durum}</Badge>
                {detail.tahliyeSureci ? <Badge bg="danger">Tahliye Süreci</Badge> : null}
              </div>
              <div className="small"><strong>Dava Türü:</strong> {detail.tur}</div>
              <div className="small"><strong>Kiracı:</strong> {detail.kiraci}</div>
              <div className="small"><strong>Taşınmaz:</strong> {detail.tasinmaz}</div>
              <div className="small"><strong>Avukat:</strong> {detail.avukat}</div>
              <div className="small"><strong>Açılış:</strong> {dateText(detail.acilisTarihi)}</div>
              <div className="small"><strong>Sonraki Duruşma:</strong> {dateText(detail.sonrakiDurusma)}</div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">Ekstra Bilgiler</div>
              <div className="small"><strong>Mahkeme:</strong> {detail.extra?.mahkeme || '—'}</div>
              <div className="small"><strong>Dosya No:</strong> {detail.extra?.dosyaNo || '—'}</div>
              <div className="small"><strong>Tebligat Yöntemi:</strong> {detail.extra?.tebligatYontemi || '—'}</div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="d-flex align-items-center mb-2">
                <div className="small text-muted">Timeline</div>
                <Button size="sm" variant="outline-primary" className="ms-auto" onClick={() => setShowEvent(true)}>Yeni İşlem Ekle</Button>
              </div>
              <div className="d-flex flex-column gap-2">
                {(detail.timeline || []).slice(0, 12).map((t: any, i: number) => (
                  <div key={`${t.date}_${i}`} className="small border rounded p-2">
                    <div className="d-flex justify-content-between">
                      <strong>{t.type}</strong>
                      <span className="text-muted">{new Date(t.date).toLocaleString('tr-TR')}</span>
                    </div>
                    <div>{t.text}</div>
                  </div>
                ))}
                {!detail.timeline?.length && <div className="small text-muted">Timeline kaydı yok.</div>}
              </div>
            </Card.Body>
          </Card>

          <Card className="border-light bg-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">Finans Özeti</div>
              <div className="small d-flex justify-content-between"><span>Alacak Toplam</span><strong>{money(detail.finansOzet?.alacakToplam || 0)}</strong></div>
              <div className="small d-flex justify-content-between"><span>Tahsil Edilen</span><strong>{money(detail.finansOzet?.tahsilEdilen || 0)}</strong></div>
              <div className="small d-flex justify-content-between"><span>Kalan</span><strong>{money(detail.finansOzet?.kalan || 0)}</strong></div>
              <div className="small d-flex justify-content-between"><span>Masraf Toplam</span><strong>{money(detail.finansOzet?.masrafToplam || 0)}</strong></div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">Hızlı Aksiyon</div>
              <div className="d-grid gap-2">
                <Button size="sm" variant="outline-danger" onClick={() => setShowExpense(true)}>Masraf Ekle</Button>
                <Button size="sm" variant="outline-success" onClick={() => setShowCollection(true)}>Tahsilat Ekle</Button>
                <Button size="sm" variant="outline-secondary" onClick={() => setShowClose(true)}>Dava Sonuçlandır</Button>
                <Button
                  size="sm"
                  variant="outline-primary"
                  onClick={() => {
                    const firstDocId = detail?.documents?.[0]?.id
                    if (firstDocId) window.open(`/api/kira/noter-documents/${firstDocId}/download`, '_blank')
                    else window.print()
                  }}
                >
                  PDF İndir
                </Button>
              </div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">PDF Belgeler</div>
              <div className="d-flex gap-2 mb-2 flex-wrap">
                <Form.Select size="sm" style={{ width: 180 }} value={docType} onChange={(e) => setDocType(e.target.value)}>
                  {DOC_TYPE_OPTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </Form.Select>
                <Form.Control size="sm" type="file" accept="application/pdf" style={{ maxWidth: 240 }} onChange={(e) => setDocFile((e.target as HTMLInputElement).files?.[0] || null)} />
                <Button size="sm" disabled={uploadingDoc} onClick={uploadDocument}>{uploadingDoc ? 'Yükleniyor...' : 'PDF Yükle'}</Button>
              </div>
              <div className="d-flex flex-column gap-1">
                {Array.isArray(detail.documents) && detail.documents.length > 0 ? detail.documents.map((d: any) => (
                  <div key={d.id} className="small d-flex justify-content-between border rounded px-2 py-1">
                    <span>{d.originalFileName}</span>
                    <a href={`/api/kira/noter-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a>
                  </div>
                )) : <div className="small text-muted">Henüz PDF yok.</div>}
              </div>
            </Card.Body>
          </Card>
        </div>
      )}
    </>
  )

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            <strong>KİRA DAVA İŞLEMLERİ</strong> — Kiracılardan kaynaklı hukuki riski izler, riskten davaya dönüşümü yönetir, masraf ve tahsilat takibini tek panelde toplar.
          </p>
          <Row className="g-2 mb-3">
            <Col xs={6} md={2}>
              <Card role="button" className="border-primary bg-light h-100" onClick={() => onCardClick('aktif')}>
                <Card.Body className="py-2 px-3"><div className="small text-muted">Aktif Dava</div><div className="fw-bold">{summary?.aktifDava ?? 0}</div></Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={2}>
              <Card role="button" className="border-danger bg-light h-100" onClick={() => onCardClick('risk')}>
                <Card.Body className="py-2 px-3"><div className="small text-muted">Riskli Kiracı</div><div className="fw-bold">{summary?.riskliKiraci ?? 0}</div></Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={2}>
              <Card role="button" className="border-info bg-light h-100" onClick={() => onCardClick('buAy')}>
                <Card.Body className="py-2 px-3"><div className="small text-muted">Bu Ay Açılan</div><div className="fw-bold">{summary?.buAyAcilan ?? 0}</div></Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={2}>
              <Card role="button" className="border-warning bg-light h-100" onClick={() => onCardClick('durusma')}>
                <Card.Body className="py-2 px-3"><div className="small text-muted">Yaklaşan Duruşma</div><div className="fw-bold">{summary?.yaklasanDurusma ?? 0}</div></Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={2}>
              <Card role="button" className="border-secondary bg-light h-100" onClick={() => onCardClick('tahsil')}>
                <Card.Body className="py-2 px-3"><div className="small text-muted">Tahsil Bekleyen</div><div className="fw-bold">{money(summary?.tahsilBekleyenToplam ?? 0)}</div></Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={2}>
              <Card role="button" className="border-dark bg-light h-100" onClick={() => onCardClick('masraf')}>
                <Card.Body className="py-2 px-3"><div className="small text-muted">Toplam Hukuki Masraf</div><div className="fw-bold">{money(summary?.toplamHukukiMasraf ?? 0)}</div></Card.Body>
              </Card>
            </Col>
          </Row>

          <div className="d-flex gap-2 flex-wrap mb-3">
            <Button size="sm" variant={activeTab === 'ACTIVE' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'ACTIVE' }, true)}>Aktif</Button>
            <Button size="sm" variant={activeTab === 'RISK' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'RISK' }, true)}>Risk</Button>
            <Button size="sm" variant={activeTab === 'RESOLVED' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'RESOLVED' }, true)}>Sonuçlanan</Button>
            <Button size="sm" variant={activeTab === 'EXPENSE' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'EXPENSE' }, true)}>Masraf</Button>
            <Button size="sm" className="ms-auto" onClick={() => setShowCreate(true)}>+ Yeni Dava</Button>
          </div>

          <Row className="g-2 align-items-end">
            <Col md={3}>
              <Form.Label className="small">Ara</Form.Label>
              <Form.Control size="sm" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Dava no, kiracı, taşınmaz..." />
            </Col>
            {activeTab !== 'RISK' && activeTab !== 'EXPENSE' && (
              <>
                <Col md={2}>
                  <Form.Label className="small">Tür</Form.Label>
                  <Form.Select size="sm" value={caseType} onChange={(e) => setUrl({ caseType: e.target.value || null }, true)}>
                    <option value="">Tümü</option>
                    <option value="TAHLIYE">Tahliye</option>
                    <option value="ICRA">İcra</option>
                    <option value="ALACAK">Alacak</option>
                    <option value="TESPIT">Tespit</option>
                  </Form.Select>
                </Col>
                <Col md={2}>
                  <Form.Label className="small">Durum</Form.Label>
                  <Form.Select size="sm" value={status} onChange={(e) => setUrl({ status: e.target.value || null }, true)}>
                    <option value="">Tümü</option>
                    <option value="DRAFT">Taslak</option>
                    <option value="READY_FOR_NOTARY">Notere Hazır</option>
                    <option value="SENT">Gönderildi</option>
                    <option value="DELIVERED">Tebliğ Edildi</option>
                    <option value="RETURNED">İade Döndü</option>
                    <option value="LEGAL_PROCESS_STARTED">Hukuki Süreç Başladı</option>
                    <option value="PAYMENT_RECEIVED">Tahsil Edildi</option>
                    <option value="CLOSED">Kapatıldı</option>
                  </Form.Select>
                </Col>
              </>
            )}
            {activeTab === 'RISK' && (
              <Col md={2}>
                <Form.Label className="small">Min Risk</Form.Label>
                <Form.Select size="sm" value={riskMin} onChange={(e) => setUrl({ riskMin: e.target.value }, true)}>
                  <option value="0">0+</option>
                  <option value="40">40+</option>
                  <option value="60">60+</option>
                  <option value="80">80+</option>
                </Form.Select>
              </Col>
            )}
            {activeTab !== 'RISK' && activeTab !== 'EXPENSE' && (
              <Col md={2}>
                <Form.Label className="small">Avukat</Form.Label>
                <Form.Select size="sm" value={lawyerId} onChange={(e) => setUrl({ lawyerId: e.target.value || null }, true)}>
                  <option value="">Tümü</option>
                  {users.map((u: any) => (
                    <option key={u.id} value={u.id}>
                      {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                    </option>
                  ))}
                </Form.Select>
              </Col>
            )}
            {activeTab === 'EXPENSE' && (
              <>
                <Col md={2}>
                  <Form.Label className="small">Tarih Başlangıç</Form.Label>
                  <Form.Control size="sm" type="date" value={from} onChange={(e) => setUrl({ from: e.target.value || null }, true)} />
                </Col>
                <Col md={2}>
                  <Form.Label className="small">Tarih Bitiş</Form.Label>
                  <Form.Control size="sm" type="date" value={to} onChange={(e) => setUrl({ to: e.target.value || null }, true)} />
                </Col>
              </>
            )}
            <Col md="auto">
              <div className="d-flex gap-1">
                <Button size="sm" onClick={applySearch}>Uygula</Button>
                <Button size="sm" variant="outline-secondary" onClick={clearFilters}>Temizle</Button>
              </div>
            </Col>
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
                  {activeTab === 'ACTIVE' && (
                    <Table size="sm" className="mb-0">
                      <thead><tr><th>Dava No</th><th>Kiracı</th><th>Taşınmaz</th><th>Tür</th><th>Açılış</th><th>Sonraki Duruşma</th><th>Avukat</th><th>Risk</th><th>Durum</th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={9} className="text-muted p-3">Kayıt yok.</td></tr>}
                        {list.map((r: any) => (
                          <tr key={r.id} role="button" className={selectedId === r.id ? 'table-active' : ''} onClick={() => setSelectedId(r.id)}>
                            <td>{r.davaNo}</td>
                            <td>{r.kiraci}</td>
                            <td>{r.tasinmaz}</td>
                            <td>{r.tur}</td>
                            <td>{dateText(r.acilisTarihi)}</td>
                            <td>{dateText(r.sonrakiDurusma)}</td>
                            <td>{r.avukat}</td>
                            <td>{r.riskSkoru}</td>
                            <td><Badge bg={statusVariant(r.durum)}>{STATUS_LABELS[r.durum] || r.durum}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {activeTab === 'RISK' && (
                    <Table size="sm" className="mb-0">
                      <thead><tr><th>Kiracı</th><th>Taşınmaz</th><th>Ödenmeyen Kira</th><th>Kaç Aydır</th><th>Risk</th><th>Önerilen Aksiyon</th><th></th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={7} className="text-muted p-3">Risk kaydı yok.</td></tr>}
                        {list.map((r: any) => (
                          <tr key={r.leaseContractId}>
                            <td>{r.kiraci}</td>
                            <td>{r.tasinmaz}</td>
                            <td>{money(r.odenmeyenKira)}</td>
                            <td>{r.kacAydirOdemedi} ay</td>
                            <td>{r.riskSkoru}</td>
                            <td>{r.onerilenAksiyon}</td>
                            <td><Button size="sm" variant="outline-danger" onClick={() => convertRiskToCase(r)}>Davaya Çevir</Button></td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {activeTab === 'RESOLVED' && (
                    <Table size="sm" className="mb-0">
                      <thead><tr><th>Tür</th><th>Sonuç</th><th>Tahliye Oldu</th><th>Tahsil Edilen</th><th>Masraf</th><th>Net</th><th></th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={7} className="text-muted p-3">Kayıt yok.</td></tr>}
                        {list.map((r: any) => (
                          <tr key={r.id} className={selectedId === r.id ? 'table-active' : ''}>
                            <td>{r.tur}</td>
                            <td>{r.sonuc}</td>
                            <td>{r.tahliyeOldu ? 'Evet' : 'Hayır'}</td>
                            <td>{money(r.tahsilEdilen)}</td>
                            <td>{money(r.masraf)}</td>
                            <td>{money(r.net)}</td>
                            <td><Button size="sm" variant="outline-primary" onClick={() => setSelectedId(r.id)}>Detay</Button></td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {activeTab === 'EXPENSE' && (
                    <Table size="sm" className="mb-0">
                      <thead><tr><th>Dava</th><th>Tarih</th><th>Tür</th><th>Avukat</th><th>Açıklama</th><th className="text-end">Tutar</th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={6} className="text-muted p-3">Masraf kaydı yok.</td></tr>}
                        {list.map((r: any) => (
                          <tr key={r.id} role="button" onClick={() => r.caseId && setSelectedId(r.caseId)}>
                            <td>{r.dava}</td>
                            <td>{dateText(r.tarih)}</td>
                            <td>{r.tur}</td>
                            <td>{r.avukat}</td>
                            <td>{r.aciklama}</td>
                            <td className="text-end">{money(r.tutar)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </div>
              )}
            </Card.Body>
          </Card>
          <div className="d-flex align-items-center justify-content-between mt-2">
            <div className="small text-muted">
              Toplam kayıt: {total}
              {activeTab === 'EXPENSE' ? ` | Masraf Toplamı: ${money(expenseTotal)}` : ''}
            </div>
            <div className="d-flex align-items-center gap-2">
              <Button size="sm" variant="outline-secondary" disabled={offset === 0} onClick={() => setUrl({ offset: String(Math.max(0, offset - limit)) })}>Önceki</Button>
              <span className="small text-muted">{pageInfo.page} / {pageInfo.totalPages}</span>
              <Button size="sm" variant="outline-secondary" disabled={offset + limit >= total} onClick={() => setUrl({ offset: String(offset + limit) })}>Sonraki</Button>
            </div>
          </div>
        </Col>

        <Col lg={4} className="d-none d-lg-block">
          <Card>
            <Card.Header>Detay Paneli</Card.Header>
            <Card.Body>{PanelBody}</Card.Body>
          </Card>
        </Col>
      </Row>

      <Modal show={isMobilePanel && !!selectedId} onHide={() => setSelectedId(null)} fullscreen>
        <Modal.Header closeButton><Modal.Title>Detay Paneli</Modal.Title></Modal.Header>
        <Modal.Body>{PanelBody}</Modal.Body>
      </Modal>

      <Modal show={showExpense} onHide={() => setShowExpense(false)}>
        <Modal.Header closeButton><Modal.Title>Masraf Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Hesap</Form.Label>
            <Form.Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Seçiniz</option>
              {accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Tutar</Form.Label>
            <Form.Control type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Form.Group>
          <Form.Group>
            <Form.Label>Açıklama</Form.Label>
            <Form.Control value={note} onChange={(e) => setNote(e.target.value)} placeholder="Masraf açıklaması" />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowExpense(false)}>Vazgeç</Button>
          <Button disabled={saving} onClick={() => {
            if (!window.confirm('Masraf eklensin mi?')) return
            runAction({ action: 'ADD_EXPENSE', amount: Number(amount), note, accountId })
          }}>Kaydet</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showCollection} onHide={() => setShowCollection(false)}>
        <Modal.Header closeButton><Modal.Title>Tahsilat Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Hesap</Form.Label>
            <Form.Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Seçiniz</option>
              {accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Tutar</Form.Label>
            <Form.Control type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Form.Group>
          <Form.Group>
            <Form.Label>Açıklama</Form.Label>
            <Form.Control value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tahsilat açıklaması" />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCollection(false)}>Vazgeç</Button>
          <Button disabled={saving} onClick={() => {
            if (!window.confirm('Tahsilat eklensin mi?')) return
            runAction({ action: 'ADD_COLLECTION', amount: Number(amount), note, accountId })
          }}>Kaydet</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showEvent} onHide={() => setShowEvent(false)}>
        <Modal.Header closeButton><Modal.Title>Yeni İşlem Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>İşlem Türü</Form.Label>
            <Form.Select value={eventType} onChange={(e) => setEventType(e.target.value)}>
              <option value="DURUSMA">Duruşma</option>
              <option value="TEBLIGAT">Tebligat</option>
              <option value="TAHSILAT">Tahsilat Notu</option>
              <option value="MASRAF">Masraf Notu</option>
              <option value="NOT">Not</option>
            </Form.Select>
          </Form.Group>
          <Form.Group>
            <Form.Label>Açıklama</Form.Label>
            <Form.Control as="textarea" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowEvent(false)}>Vazgeç</Button>
          <Button disabled={saving} onClick={() => runAction({ action: 'ADD_EVENT', eventType, note })}>Ekle</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showClose} onHide={() => setShowClose(false)}>
        <Modal.Header closeButton><Modal.Title>Dava Sonuçlandır</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Sonuç</Form.Label>
            <Form.Select value={closingResult} onChange={(e) => setClosingResult(e.target.value)}>
              <option value="KAZANDI">Kazandı</option>
              <option value="KAYBETTI">Kaybetti</option>
              <option value="UZLASMA">Uzlaşma</option>
            </Form.Select>
          </Form.Group>
          <Form.Check
            type="checkbox"
            id="close-evicted"
            checked={closingEvicted}
            onChange={(e) => setClosingEvicted(e.target.checked)}
            label="Tahliye gerçekleşti"
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowClose(false)}>Vazgeç</Button>
          <Button variant="danger" disabled={saving} onClick={() => {
            if (!window.confirm('Dava sonuçlandırılsın mı? Bu işlem kritik bir aksiyondur.')) return
            runAction({ action: 'CLOSE_CASE', result: closingResult, evicted: closingEvicted })
          }}>Sonuçlandır</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showCreate} onHide={() => setShowCreate(false)} size="lg" scrollable>
        <Modal.Header closeButton><Modal.Title>Yeni Dava Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Row className="g-2">
            <Col md={12}>
              <Form.Label>Sözleşme *</Form.Label>
              <Form.Select value={createForm.leaseContractId} onChange={(e) => setCreateForm((s) => ({ ...s, leaseContractId: e.target.value }))}>
                <option value="">Seçiniz</option>
                {leases.map((x: any) => (
                  <option key={x.id} value={x.id}>
                    {x.contractNo} - {x.property?.title || 'Taşınmaz'} - {x.tenantCari?.name || 'Kiracı'}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label>Dava Türü</Form.Label>
              <Form.Select value={createForm.caseType} onChange={(e) => setCreateForm((s) => ({ ...s, caseType: e.target.value }))}>
                <option value="TAHLIYE">Tahliye</option>
                <option value="ICRA">İcra</option>
                <option value="ALACAK">Alacak</option>
                <option value="TESPIT">Tespit</option>
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label>Durum</Form.Label>
              <Form.Select value={createForm.status} onChange={(e) => setCreateForm((s) => ({ ...s, status: e.target.value }))}>
                <option value="DRAFT">Taslak</option>
                <option value="READY_FOR_NOTARY">Notere Hazır</option>
                <option value="SENT">Gönderildi</option>
                <option value="DELIVERED">Tebliğ Edildi</option>
                <option value="RETURNED">İade Döndü</option>
                <option value="LEGAL_PROCESS_STARTED">Hukuki Süreç Başladı</option>
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label>Avukat</Form.Label>
              <Form.Select value={createForm.lawyerId} onChange={(e) => setCreateForm((s) => ({ ...s, lawyerId: e.target.value }))}>
                <option value="">Atama Yok</option>
                {users.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label>Açılış Tarihi</Form.Label>
              <Form.Control type="date" value={createForm.noticeDate} onChange={(e) => setCreateForm((s) => ({ ...s, noticeDate: e.target.value }))} />
            </Col>
            <Col md={4}>
              <Form.Label>Sonraki Duruşma</Form.Label>
              <Form.Control type="date" value={createForm.nextHearingDate} onChange={(e) => setCreateForm((s) => ({ ...s, nextHearingDate: e.target.value }))} />
            </Col>
            <Col md={4}>
              <Form.Label>Alacak Tutarı</Form.Label>
              <Form.Control type="number" step="0.01" value={createForm.debtAmount} onChange={(e) => setCreateForm((s) => ({ ...s, debtAmount: e.target.value }))} />
            </Col>
            <Col md={6}>
              <Form.Label>Dava No (opsiyonel)</Form.Label>
              <Form.Control value={createForm.journalNo} onChange={(e) => setCreateForm((s) => ({ ...s, journalNo: e.target.value }))} placeholder="Örn: 2026/145" />
            </Col>
            <Col md={4}>
              <Form.Label>Mahkeme</Form.Label>
              <Form.Control value={createForm.courtName} onChange={(e) => setCreateForm((s) => ({ ...s, courtName: e.target.value }))} placeholder="Sulh Hukuk vb." />
            </Col>
            <Col md={4}>
              <Form.Label>Dosya No</Form.Label>
              <Form.Control value={createForm.fileNo} onChange={(e) => setCreateForm((s) => ({ ...s, fileNo: e.target.value }))} placeholder="2026/..." />
            </Col>
            <Col md={4}>
              <Form.Label>Tebligat Yöntemi</Form.Label>
              <Form.Control value={createForm.deliveryMethod} onChange={(e) => setCreateForm((s) => ({ ...s, deliveryMethod: e.target.value }))} placeholder="Noter / İadeli Taahhütlü" />
            </Col>
            <Col md={12}>
              <Form.Label>Not</Form.Label>
              <Form.Control as="textarea" rows={3} value={createForm.note} onChange={(e) => setCreateForm((s) => ({ ...s, note: e.target.value }))} />
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCreate(false)}>Vazgeç</Button>
          <Button disabled={saving} onClick={createCase}>Dava Kaydı Oluştur</Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
