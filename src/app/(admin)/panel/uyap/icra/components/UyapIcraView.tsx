'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Badge, Button, Card, Col, Form, Modal, ProgressBar, Row, Table } from 'react-bootstrap'

type TabKey = 'ACTIVE' | 'REMOVAL' | 'RESOLVED' | 'CREDITOR'
type ViewProps = {
  moduleTitle?: string
  moduleDescription?: string
  analysisTabLabel?: string
  activeTabLabel?: string
  removalTabLabel?: string
  resolvedTabLabel?: string
  createButtonLabel?: string
  forceProcessKind?: 'IDARI' | 'ICRA'
  kpiActivePropertyLabel?: string
}

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Aktif',
  REMOVAL_IN_PROGRESS: 'Kaldırma Sürecinde',
  RESOLVED: 'Sonuçlandı',
  CANCELLED: 'İptal',
}

const SCOPE_LABELS: Record<string, string> = {
  portfolio: 'Portföy',
  customer: 'Müşteri',
}

const STAGE_ORDER = ['STARTED', 'DOC_PREP', 'APPLICATION_SENT', 'IN_REVIEW', 'PENDING_APPROVAL', 'RELEASED']
const STAGE_LABELS: Record<string, string> = {
  STARTED: 'Başlatıldı',
  DOC_PREP: 'Evrak Hazırlık',
  APPLICATION_SENT: 'Başvuru Yapıldı',
  IN_REVIEW: 'İncelemede',
  PENDING_APPROVAL: 'Onay Bekliyor',
  APPROVED: 'Onaylandı',
  REJECTED: 'Ret',
  RELEASED: 'Kaldırıldı',
}

const EVENT_LABELS: Record<string, string> = {
  LIEN_PLACED: 'Haciz konuldu',
  NOTIFICATION: 'Tebligat',
  PAYMENT: 'Ödeme yapıldı',
  INSTALLMENT: 'Taksitlendirme',
  SETTLEMENT: 'Uzlaşma',
  REMOVAL_STARTED: 'Kaldırma başvurusu',
  APPLICATION_SUBMITTED: 'Başvuru yapıldı',
  DOCUMENT_SUBMITTED: 'Evrak teslim edildi',
  REVIEW_STARTED: 'İnceleme aşaması',
  EXTRA_DOCUMENT_REQUESTED: 'Ek evrak talebi',
  APPROVED: 'Onay',
  REJECTED: 'Ret',
  RELEASED: 'Kaldırıldı',
  NOTE: 'Not',
}

function money(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n || 0)
}

function dateText(v?: string | Date | null) {
  if (!v) return '—'
  return new Date(v).toLocaleDateString('tr-TR')
}

function stagePercent(stage?: string | null) {
  if (!stage) return 0
  const i = STAGE_ORDER.indexOf(stage)
  if (i < 0) return 0
  return Math.round(((i + 1) / STAGE_ORDER.length) * 100)
}

export default function UyapIcraView({
  moduleTitle = 'İCRA / HACİZ RİSK YÖNETİM MERKEZİ',
  moduleDescription = 'Hangi taşınmazda haciz var, kim koymuş, finansal risk ne, satışa engel mi ve kaldırma süreci nerede tek ekranda.',
  analysisTabLabel = 'Alacaklı Analizi',
  activeTabLabel = 'Aktif Hacizler',
  removalTabLabel = 'Kaldırma Süreci',
  resolvedTabLabel = 'Sonuçlanan',
  createButtonLabel = '+ Yeni Haciz Kaydı',
  forceProcessKind,
  kpiActivePropertyLabel = 'Toplam Hacizli',
}: ViewProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const tab = ((searchParams.get('tab') || 'ACTIVE').toUpperCase() as TabKey)
  const activeTab: TabKey = ['ACTIVE', 'REMOVAL', 'RESOLVED', 'CREDITOR'].includes(tab) ? tab : 'ACTIVE'
  const q = searchParams.get('q') || ''
  const scope = searchParams.get('scope') || ''
  const lienType = searchParams.get('lienType') || ''
  const priority = searchParams.get('priority') || ''
  const riskLevel = searchParams.get('riskLevel') || ''
  const from = searchParams.get('from') || ''
  const to = searchParams.get('to') || ''
  const dateField = searchParams.get('dateField') || 'LIEN'
  const companyId = searchParams.get('companyId') || ''
  const blocking = searchParams.get('blocking') || ''
  const status = searchParams.get('status') || ''
  const institution = searchParams.get('institution') || ''
  const offset = Math.max(0, Number(searchParams.get('offset') || 0))
  const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit') || 25)))

  const [qInput, setQInput] = useState(q)
  const [loading, setLoading] = useState(false)
  const [summary, setSummary] = useState<any>(null)
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<any | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const [properties, setProperties] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [caris, setCaris] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])

  const [showCreate, setShowCreate] = useState(false)
  const [showCreateCari, setShowCreateCari] = useState(false)
  const [showPayment, setShowPayment] = useState(false)
  const [showNote, setShowNote] = useState(false)
  const [showClose, setShowClose] = useState(false)
  const [showStage, setShowStage] = useState(false)
  const [saving, setSaving] = useState(false)

  const [docType, setDocType] = useState('HACIZ_BELGESI')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payAccountId, setPayAccountId] = useState('')
  const [noteText, setNoteText] = useState('')
  const [noteActor, setNoteActor] = useState('')
  const [stageType, setStageType] = useState('IN_REVIEW')
  const [stageDeadline, setStageDeadline] = useState('')
  const [stageResponsible, setStageResponsible] = useState('')
  const [closeResult, setCloseResult] = useState('KALDIRILDI')
  const [closeResultNote, setCloseResultNote] = useState('')
  const [newCariName, setNewCariName] = useState('')
  const [newCariPhone, setNewCariPhone] = useState('')
  const [newCariEmail, setNewCariEmail] = useState('')

  const [createForm, setCreateForm] = useState({
    propertyId: '',
    ownerId: '',
    ownerName: '',
    propertyScope: 'portfolio',
    processKind: forceProcessKind || 'ICRA',
    institutionPreset: '',
    institutionCustom: '',
    addInstitutionAsCari: false,
    institutionPhone: '',
    institutionEmail: '',
    lienType: 'BANKA',
    otherLienType: '',
    creditorName: '',
    creditorCariId: '',
    totalAmount: '',
    paidAmount: '',
    priorityRank: '1',
    isBlockingSale: true,
    riskScore: '',
    lienDate: new Date().toISOString().slice(0, 10),
    notificationDate: '',
    fileNo: '',
    estimatedResolveAt: '',
    companyId: '',
    notes: '',
  })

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

  const pageInfo = useMemo(() => {
    const page = Math.floor(offset / limit) + 1
    const totalPages = Math.max(1, Math.ceil((total || 0) / limit))
    return { page, totalPages }
  }, [offset, limit, total])

  const fetchList = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/uyap/icra?${searchParams.toString()}`)
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Liste alınamadı')
      setSummary(data.summary || null)
      setList(Array.isArray(data.list) ? data.list : [])
      setTotal(Number(data.total || 0))
      if (selectedId && !data.list?.some((x: any) => x.id === selectedId)) setSelectedId(null)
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
      const res = await fetch(`/api/uyap/icra/${id}`)
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Detay alınamadı')
      setDetail(data)
    } catch {
      setDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }

  const fetchStatic = async () => {
    const [pRes, cRes, cariRes, accRes] = await Promise.all([
      fetch('/api/properties'),
      fetch('/api/customers'),
      fetch('/api/finans/caris'),
      fetch('/api/finans/accounts'),
    ])
    const [pData, cData, cariData, accData] = await Promise.all([pRes.json(), cRes.json(), cariRes.json(), accRes.json()])
    setProperties(Array.isArray(pData) ? pData : [])
    setCustomers(Array.isArray(cData) ? cData : [])
    setCaris(Array.isArray(cariData) ? cariData : [])
    setAccounts(Array.isArray(accData) ? accData : [])
  }

  useEffect(() => { setQInput(q) }, [q])
  useEffect(() => {
    if (!forceProcessKind) return
    if ((searchParams.get('processKind') || '').toUpperCase() === forceProcessKind) return
    const next = new URLSearchParams(searchParams.toString())
    next.set('processKind', forceProcessKind)
    if (!next.get('limit')) next.set('limit', String(limit))
    router.replace(`${pathname}?${next.toString()}`)
  }, [forceProcessKind, searchParams.toString(), pathname, router, limit])
  useEffect(() => { fetchList() }, [searchParams.toString()])
  useEffect(() => { fetchStatic() }, [])
  useEffect(() => { if (selectedId) fetchDetail(selectedId); else setDetail(null) }, [selectedId])

  const applySearch = () => setUrl({ q: qInput || null }, true)
  const clearFilters = () => {
    setQInput('')
    setUrl({
      q: null, scope: null, lienType: null, priority: null, riskLevel: null, from: null, to: null, dateField: null, companyId: null, blocking: null, status: null, institution: null,
    }, true)
  }

  const createRecord = async () => {
    if (!createForm.propertyId) return window.alert('Taşınmaz seçmelisin.')
    if (createForm.lienType === 'DIGER' && !createForm.otherLienType.trim()) {
      return window.alert('Diğer haciz türünü yazmalısın.')
    }
    if (!window.confirm('Yeni kayıt oluşturulsun mu?')) return
    setSaving(true)
    try {
      let creditorName = createForm.creditorName.trim()
      if (createForm.institutionPreset && createForm.institutionPreset !== 'DIGER') creditorName = createForm.institutionPreset
      if (createForm.institutionPreset === 'DIGER' && createForm.institutionCustom.trim()) creditorName = createForm.institutionCustom.trim()
      if (!creditorName) throw new Error('Kurum/Alacaklı zorunlu')

      let creditorCariId = createForm.creditorCariId || ''
      if (createForm.addInstitutionAsCari && !creditorCariId) {
        const cariRes = await fetch('/api/finans/caris', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: creditorName,
            type: 'ResmiKurum',
            phone: createForm.institutionPhone.trim() || undefined,
            email: createForm.institutionEmail.trim() || undefined,
          }),
        })
        const cariData = await cariRes.json()
        if (!cariRes.ok || cariData?.error) throw new Error(cariData?.error || 'Kurum cari olarak eklenemedi')
        creditorCariId = cariData.id
        setCaris((prev) => [cariData, ...prev])
      }

      const res = await fetch('/api/uyap/icra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...createForm,
          processKind: forceProcessKind || createForm.processKind,
          creditorName,
          creditorCariId: creditorCariId || null,
          totalAmount: Number(createForm.totalAmount || 0),
          paidAmount: Number(createForm.paidAmount || 0),
          priorityRank: Number(createForm.priorityRank || 1),
          riskScore: createForm.riskScore ? Number(createForm.riskScore) : undefined,
          estimatedResolveAt: createForm.estimatedResolveAt || null,
        }),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Kayıt açılamadı')
      setShowCreate(false)
      setUrl({ tab: 'ACTIVE' }, true)
      setSelectedId(data.id)
      await fetchList()
    } catch (err: any) {
      window.alert(err?.message || 'Kayıt açılamadı')
    } finally {
      setSaving(false)
    }
  }

  const createCariQuick = async () => {
    if (!newCariName.trim()) return window.alert('Cari adı zorunlu.')
    setSaving(true)
    try {
      const res = await fetch('/api/finans/caris', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCariName.trim(),
          type: 'ResmiKurum',
          phone: newCariPhone.trim() || undefined,
          email: newCariEmail.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Cari eklenemedi')
      setCaris((prev) => [data, ...prev])
      setCreateForm((s) => ({
        ...s,
        creditorCariId: data.id,
        creditorName: s.creditorName || data.name,
      }))
      setShowCreateCari(false)
      setNewCariName('')
      setNewCariPhone('')
      setNewCariEmail('')
    } catch (err: any) {
      window.alert(err?.message || 'Cari eklenemedi')
    } finally {
      setSaving(false)
    }
  }

  const runAction = async (payload: Record<string, unknown>) => {
    if (!selectedId) return
    setSaving(true)
    try {
      const res = await fetch(`/api/uyap/icra/${selectedId}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'İşlem başarısız')
      await Promise.all([fetchList(), fetchDetail(selectedId)])
      setShowPayment(false)
      setShowNote(false)
      setShowClose(false)
      setShowStage(false)
      setPayAmount('')
      setNoteText('')
      setNoteActor('')
    } catch (err: any) {
      window.alert(err?.message || 'İşlem başarısız')
    } finally {
      setSaving(false)
    }
  }

  const runActionFor = async (id: string, payload: Record<string, unknown>) => {
    setSelectedId(id)
    setSaving(true)
    try {
      const res = await fetch(`/api/uyap/icra/${id}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'İşlem başarısız')
      await Promise.all([fetchList(), fetchDetail(id)])
    } catch (err: any) {
      window.alert(err?.message || 'İşlem başarısız')
    } finally {
      setSaving(false)
    }
  }

  const uploadDoc = async () => {
    if (!selectedId) return
    if (!docFile) return window.alert('PDF seçmelisin.')
    if (docFile.type !== 'application/pdf') return window.alert('Sadece PDF yüklenebilir.')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', docFile)
      fd.append('docType', docType)
      const res = await fetch(`/api/uyap/icra/${selectedId}/documents`, { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'PDF yüklenemedi')
      setDocFile(null)
      await fetchDetail(selectedId)
    } catch (err: any) {
      window.alert(err?.message || 'PDF yüklenemedi')
    } finally {
      setUploading(false)
    }
  }

  const cardClick = (k: string) => {
    if (k === 'total') return setUrl({ tab: 'ACTIVE' }, true)
    if (k === 'portfolio') return setUrl({ tab: 'ACTIVE', scope: 'portfolio' }, true)
    if (k === 'customer') return setUrl({ tab: 'ACTIVE', scope: 'customer' }, true)
    if (k === 'active') return setUrl({ tab: 'ACTIVE' }, true)
    if (k === 'removal') return setUrl({ tab: 'REMOVAL' }, true)
    if (k === 'amount') return setUrl({ tab: 'ACTIVE' }, true)
    if (k === 'blocking') return setUrl({ tab: 'ACTIVE', blocking: '1' }, true)
  }

  const DetailPanel = (
    <>
      {!selectedId && <p className="text-muted mb-0">Detay için listeden kayıt seçin.</p>}
      {selectedId && detailLoading && <p className="text-muted mb-0">Detay yükleniyor...</p>}
      {selectedId && !detailLoading && detail && (
        <div className="d-flex flex-column gap-3">
          <Card className="border-light bg-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-1">Üst Alan</div>
              <div className="small"><strong>Taşınmaz:</strong> {detail.tasinmaz}</div>
              <div className="small"><strong>Malik:</strong> {detail.malik}</div>
              <div className="small"><strong>Tür:</strong> <Badge bg={detail.tur === 'portfolio' ? 'primary' : 'secondary'}>{SCOPE_LABELS[detail.tur] || detail.tur}</Badge></div>
              <div className="small"><strong>Haciz Türü:</strong> {detail.hacizTuru}</div>
              <div className="small"><strong>Alacaklı:</strong> {detail.alacakli}</div>
              <div className="small"><strong>Dosya No:</strong> {detail.dosyaNo || '—'}</div>
              <div className="small"><strong>Tutar:</strong> {money(detail.tutar)}</div>
              <div className="small"><strong>Tebligat:</strong> {dateText(detail.tebligatTarihi)}</div>
              <div className="small"><strong>Öncelik:</strong> {detail.oncelik}</div>
              <div className="small"><strong>Satışa Engel:</strong> {detail.satisaEngel ? <Badge bg="danger">Evet</Badge> : <Badge bg="success">Hayır</Badge>}</div>
              <div className="small"><strong>Durum:</strong> <Badge bg={detail.durum === 'ACTIVE' ? 'danger' : detail.durum === 'REMOVAL_IN_PROGRESS' ? 'warning' : 'success'}>{STATUS_LABELS[detail.durum] || detail.durum}</Badge></div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="d-flex align-items-center mb-2">
                <div className="small text-muted">Timeline</div>
                <Button size="sm" variant="outline-primary" className="ms-auto" onClick={() => setShowStage(true)}>Yeni Aşama Ekle</Button>
              </div>
              <div className="d-flex flex-column gap-2">
                {(detail.timeline || []).map((e: any) => (
                  <div key={e.id} className="small border rounded p-2">
                    <div className="d-flex justify-content-between">
                      <strong>{EVENT_LABELS[e.type] || e.type}</strong>
                      <span className="text-muted">{new Date(e.date).toLocaleString('tr-TR')}</span>
                    </div>
                    <div>{e.note || '—'} {e.stage ? `| ${STAGE_LABELS[e.stage] || e.stage}` : ''}</div>
                  </div>
                ))}
              </div>
            </Card.Body>
          </Card>

          <Card className="border-light bg-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">Finans Özeti</div>
              <div className="small d-flex justify-content-between"><span>Toplam Borç</span><strong>{money(detail.finansOzet?.toplamBorc || 0)}</strong></div>
              <div className="small d-flex justify-content-between"><span>Ödenen</span><strong>{money(detail.finansOzet?.odenen || 0)}</strong></div>
              <div className="small d-flex justify-content-between"><span>Kalan</span><strong>{money(detail.finansOzet?.kalan || 0)}</strong></div>
              <div className="small d-flex justify-content-between"><span>Masraf</span><strong>{money(detail.finansOzet?.masraf || 0)}</strong></div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">Kaldırma Aşaması</div>
              <div className="small mb-1">{STAGE_LABELS[detail.asama] || detail.asama || 'Başlatılmadı'}</div>
              <ProgressBar now={stagePercent(detail.asama)} />
              <div className="small mt-2 d-flex justify-content-between">
                <span>Sonraki hedef tarih</span>
                <strong>{dateText(detail.tahminiSonuc)}</strong>
              </div>
              <div className="small d-flex justify-content-between">
                <span>Sorumlu kişi</span>
                <strong>{detail.stageResponsible || '—'}</strong>
              </div>
              <div className="small d-flex justify-content-between">
                <span>Durum</span>
                <strong>{detail.asama ? 'Devam ediyor' : 'Bekliyor'}</strong>
              </div>
              <div className="d-flex gap-1 mt-2 flex-wrap">
                <Button size="sm" variant="outline-warning" onClick={() => runAction({ action: 'START_REMOVAL' })}>Kaldırma Başlat</Button>
                <Button size="sm" variant="outline-secondary" onClick={() => runAction({ action: 'ADVANCE_STAGE', stage: 'IN_REVIEW' })}>İncelemede</Button>
                <Button size="sm" variant="outline-secondary" onClick={() => runAction({ action: 'ADVANCE_STAGE', stage: 'PENDING_APPROVAL' })}>Onay Bekliyor</Button>
                <Button size="sm" variant="outline-success" onClick={() => runAction({ action: 'ADVANCE_STAGE', stage: 'RELEASED' })}>Kaldırıldı</Button>
              </div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">Hızlı Aksiyon</div>
              <div className="d-grid gap-2">
                <Button size="sm" variant="outline-danger" onClick={() => setShowPayment(true)}>Ödeme Ekle</Button>
                <Button size="sm" variant="outline-primary" onClick={() => setShowStage(true)}>Yeni Aşama Ekle</Button>
                <Button size="sm" variant="outline-secondary" onClick={() => setShowNote(true)}>Kurumla Görüşme Notu</Button>
                <Button size="sm" variant="outline-secondary" onClick={() => setDocType('DIGER')}>Belge Yükle</Button>
                <Button size="sm" variant="outline-dark" onClick={() => setShowClose(true)}>Süreci Kapat</Button>
              </div>
            </Card.Body>
          </Card>

          <Card className="border-light">
            <Card.Body className="py-2">
              <div className="small text-muted mb-2">PDF Belgeler</div>
              <div className="d-flex gap-2 mb-2 flex-wrap">
                <Form.Select size="sm" style={{ width: 200 }} value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="HACIZ_BELGESI">Haciz Belgesi</option>
                  <option value="TEBLIGAT">Tebligat</option>
                  <option value="ODEME_DEKONTU">Ödeme Dekontu</option>
                  <option value="KALDIRMA_BASVURUSU">Kaldırma Başvurusu</option>
                  <option value="KALDIRMA_ONAYI">Kaldırma Onayı</option>
                  <option value="DIGER">Diğer</option>
                </Form.Select>
                <Form.Control size="sm" type="file" accept="application/pdf" style={{ maxWidth: 240 }} onChange={(e) => setDocFile((e.target as HTMLInputElement).files?.[0] || null)} />
                <Button size="sm" disabled={uploading} onClick={uploadDoc}>{uploading ? 'Yükleniyor...' : 'PDF Yükle'}</Button>
              </div>
              <div className="d-flex flex-column gap-1">
                {(detail.documents || []).map((d: any) => (
                  <div key={d.id} className="small d-flex justify-content-between border rounded px-2 py-1">
                    <span>{d.fileName}</span>
                    <a href={`/api/uyap/icra-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a>
                  </div>
                ))}
                {!detail.documents?.length && <div className="small text-muted">Belge yok.</div>}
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
            <strong>{moduleTitle}</strong> — {moduleDescription}
          </p>

          <Row className="g-2 mb-3">
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('total')} className="border-primary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">{kpiActivePropertyLabel}</div><div className="fw-bold">{summary?.toplamHacizliTasinmaz ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('portfolio')} className="border-info bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Portföy Hacizli</div><div className="fw-bold">{summary?.portfoyHacizli ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('customer')} className="border-secondary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Müşteri Hacizli</div><div className="fw-bold">{summary?.musteriHacizli ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('active')} className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Aktif Haciz</div><div className="fw-bold">{summary?.aktifHacizSayisi ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('removal')} className="border-warning bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Kaldırma Sürecinde</div><div className="fw-bold">{summary?.kaldirmaSurecinde ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('amount')} className="border-dark bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Toplam Haciz Tutarı</div><div className="fw-bold">{money(summary?.toplamHacizTutari ?? 0)}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => cardClick('blocking')} className="border-danger-subtle bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Satışa Engel Olan</div><div className="fw-bold">{summary?.satisaEngelOlan ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => setUrl({ from: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10) }, true)} className="border-secondary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Bu Ay Eklenen Şerhler</div><div className="fw-bold">{summary?.buAyEklenenSerhler ?? 0}</div></Card.Body></Card></Col>
            <Col xs={6} md={2}><Card role="button" onClick={() => setUrl({ tab: 'REMOVAL' }, true)} className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">7 Gün Deadline</div><div className="fw-bold">{summary?.yediGunDeadline ?? 0}</div></Card.Body></Card></Col>
          </Row>

          <div className="d-flex gap-2 flex-wrap mb-3">
            <Button size="sm" variant={activeTab === 'ACTIVE' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'ACTIVE' }, true)}>{activeTabLabel}</Button>
            <Button size="sm" variant={activeTab === 'REMOVAL' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'REMOVAL' }, true)}>{removalTabLabel}</Button>
            <Button size="sm" variant={activeTab === 'RESOLVED' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'RESOLVED' }, true)}>{resolvedTabLabel}</Button>
            <Button size="sm" variant={activeTab === 'CREDITOR' ? 'primary' : 'outline-primary'} onClick={() => setUrl({ tab: 'CREDITOR' }, true)}>{analysisTabLabel}</Button>
            <Button size="sm" className="ms-auto" onClick={() => setShowCreate(true)}>{createButtonLabel}</Button>
          </div>

          <Row className="g-2 align-items-end">
            <Col md={3}><Form.Label className="small">Arama</Form.Label><Form.Control size="sm" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Taşınmaz, malik, alacaklı..." /></Col>
            <Col md={2}><Form.Label className="small">Tür</Form.Label><Form.Select size="sm" value={scope} onChange={(e) => setUrl({ scope: e.target.value || null }, true)}><option value="">Tümü</option><option value="portfolio">Portföy</option><option value="customer">Müşteri</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Haciz Türü</Form.Label><Form.Select size="sm" value={lienType} onChange={(e) => setUrl({ lienType: e.target.value || null }, true)}><option value="">Tümü</option><option value="ICRA">İcra</option><option value="BANKA">Banka</option><option value="IPOTEK">İpotek</option><option value="VERGI">Vergi</option><option value="SGK">SGK</option><option value="MAHKEME">Mahkeme</option><option value="DIGER">Diğer</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Kurum</Form.Label><Form.Control size="sm" value={institution} onChange={(e) => setUrl({ institution: e.target.value || null }, true)} placeholder="Vergi, SGK, Belediye..." /></Col>
            <Col md={1}><Form.Label className="small">Öncelik</Form.Label><Form.Select size="sm" value={priority} onChange={(e) => setUrl({ priority: e.target.value || null }, true)}><option value="">T</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Risk</Form.Label><Form.Select size="sm" value={riskLevel} onChange={(e) => setUrl({ riskLevel: e.target.value || null }, true)}><option value="">Tümü</option><option value="YUKSEK">Yüksek</option><option value="ORTA">Orta</option><option value="DUSUK">Düşük</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Durum</Form.Label><Form.Select size="sm" value={status} onChange={(e) => setUrl({ status: e.target.value || null }, true)}><option value="">Tümü</option><option value="ACTIVE">Aktif</option><option value="REMOVAL_IN_PROGRESS">Kaldırma Sürecinde</option><option value="RESOLVED">Kaldırıldı</option><option value="CANCELLED">İptal</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Şirket</Form.Label><Form.Control size="sm" value={companyId} onChange={(e) => setUrl({ companyId: e.target.value || null }, true)} placeholder="Company ID" /></Col>
            <Col md={2}><Form.Label className="small">Satışa Engel</Form.Label><Form.Select size="sm" value={blocking} onChange={(e) => setUrl({ blocking: e.target.value || null }, true)}><option value="">Tümü</option><option value="1">Evet</option><option value="0">Hayır</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Tarih Alanı</Form.Label><Form.Select size="sm" value={dateField} onChange={(e) => setUrl({ dateField: e.target.value || null }, true)}><option value="LIEN">Konulma Tarihi</option><option value="NOTIFICATION">Tebligat Tarihi</option></Form.Select></Col>
            <Col md={2}><Form.Label className="small">Başlangıç</Form.Label><Form.Control size="sm" type="date" value={from} onChange={(e) => setUrl({ from: e.target.value || null }, true)} /></Col>
            <Col md={2}><Form.Label className="small">Bitiş</Form.Label><Form.Control size="sm" type="date" value={to} onChange={(e) => setUrl({ to: e.target.value || null }, true)} /></Col>
            <Col md="auto"><div className="d-flex gap-1"><Button size="sm" onClick={applySearch}>Uygula</Button><Button size="sm" variant="outline-secondary" onClick={clearFilters}>Temizle</Button></div></Col>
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
                      <thead><tr><th>Taşınmaz</th><th>Malik</th><th>Tür</th><th>Kurum</th><th>Şerh/Haciz Türü</th><th>Konulma</th><th>Tebligat</th><th>Tutar</th><th>Öncelik</th><th>Satışa Engel</th><th>Durum</th><th>Risk</th><th>Aksiyon</th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={13} className="text-muted p-3">Kayıt yok.</td></tr>}
                        {list.map((r: any) => (
                          <tr key={r.id} role="button" className={selectedId === r.id ? 'table-active' : ''} onClick={() => setSelectedId(r.id)}>
                            <td>{r.tasinmaz}</td><td>{r.malik}</td><td>{SCOPE_LABELS[r.tur] || r.tur}</td><td>{r.alacakli}</td><td>{r.hacizTuru}</td><td>{dateText(r.hacizTarihi)}</td><td>{dateText(r.tebligatTarihi)}</td><td>{money(r.tutar)}</td><td>{r.oncelikSirasi}</td><td>{r.satsaEngel ? <Badge bg="danger">Engel</Badge> : <Badge bg="success">Uygun</Badge>}</td><td><Badge bg={r.durum === 'ACTIVE' ? 'danger' : r.durum === 'REMOVAL_IN_PROGRESS' ? 'warning' : 'success'}>{STATUS_LABELS[r.durum] || r.durum || '—'}</Badge></td><td>{r.riskSeviyesi || r.riskSkoru}</td>
                            <td onClick={(e) => e.stopPropagation()}>
                              <div className="d-flex gap-1 flex-wrap">
                                <Button size="sm" variant="outline-warning" onClick={() => runActionFor(r.id, { action: 'START_REMOVAL' })}>Kaldırma Başlat</Button>
                                <Button size="sm" variant="outline-secondary" onClick={() => { setSelectedId(r.id); setShowNote(true) }}>Not</Button>
                                <Button size="sm" variant="outline-primary" onClick={() => { setSelectedId(r.id); setDocType('HACIZ_BELGESI'); window.alert('Belge yükleme alanı sağ panelde açıldı.'); }}>Belge</Button>
                                <Button size="sm" variant="outline-dark" onClick={() => runActionFor(r.id, { action: 'CLOSE_PROCESS', result: 'KALDIRILDI' })}>Sonuçlandır</Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {activeTab === 'REMOVAL' && (
                    <Table size="sm" className="mb-0">
                      <thead><tr><th>Taşınmaz</th><th>Kurum</th><th>Tür</th><th>Kalan Borç / Tür</th><th>Başvuru</th><th>Mevcut Aşama</th><th>Aşama Barı</th><th>Sonraki Deadline</th><th>Risk</th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={9} className="text-muted p-3">Kayıt yok.</td></tr>}
                        {list.map((r: any) => (
                          <tr key={r.id} role="button" className={selectedId === r.id ? 'table-active' : ''} onClick={() => setSelectedId(r.id)}>
                            <td>{r.tasinmaz}</td><td>{r.alacakli}</td><td>{SCOPE_LABELS[r.tur] || r.tur}</td><td>{money(r.kalanBorc)} / {r.hacizTuru}</td><td>{dateText(r.basvuruTarihi)}</td><td>{STAGE_LABELS[r.asama] || r.asama}</td><td style={{ minWidth: 120 }}><ProgressBar now={stagePercent(r.asama)} /></td><td>{dateText(r.tahminiSonuc)}</td><td><Badge bg={r.deadlineRisk === 'YUKSEK' ? 'danger' : r.deadlineRisk === 'ORTA' ? 'warning' : 'success'}>{r.deadlineRisk || 'DUSUK'}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {activeTab === 'RESOLVED' && (
                    <Table size="sm" className="mb-0">
                      <thead><tr><th>Taşınmaz</th><th>Kurum</th><th>Şerh Türü</th><th>Tutar</th><th>Kaldırma Tarihi</th><th>Süre (gün)</th><th>Sonuç</th><th>Not</th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={8} className="text-muted p-3">Kayıt yok.</td></tr>}
                        {list.map((r: any) => (
                          <tr key={r.id} role="button" className={selectedId === r.id ? 'table-active' : ''} onClick={() => setSelectedId(r.id)}>
                            <td>{r.tasinmaz}</td><td>{r.alacakli}</td><td>{r.hacizTuru}</td><td>{money(r.tutar)}</td><td>{dateText(r.kaldirmaTarihi)}</td><td>{r.sureGun || '—'}</td><td>{r.sonuc || 'KALDIRILDI'}</td><td>{r.not || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {activeTab === 'CREDITOR' && (
                    <Table size="sm" className="mb-0">
                      <thead><tr><th>Kurum</th><th>Aktif Şerh</th><th>Kaldırılan</th><th>Toplam Borç</th><th>Toplam Alacak</th><th>Ortalama Süre</th><th>Kaldırma Oranı</th><th>Ret Oranı</th></tr></thead>
                      <tbody>
                        {list.length === 0 && <tr><td colSpan={8} className="text-muted p-3">Kayıt yok.</td></tr>}
                        {list.map((r: any, i: number) => (
                          <tr key={`${r.alacakli}_${i}`}>
                            <td>{r.alacakli}</td><td>{r.aktifHaciz}</td><td>{r.kaldirilanSayisi || 0}</td><td>{money(r.toplamBorc || 0)}</td><td>{money(r.toplamAlacak)}</td><td>{r.ortalamaSure} gün</td><td>%{r.kaldirmaOrani}</td><td>%{r.retOrani || 0}</td>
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
            <Card.Header>Sağ Detay Paneli</Card.Header>
            <Card.Body>{DetailPanel}</Card.Body>
          </Card>
        </Col>
      </Row>

      <Modal show={showCreate} onHide={() => setShowCreate(false)} size="lg" scrollable>
        <Modal.Header closeButton><Modal.Title>Yeni Haciz Kaydı</Modal.Title></Modal.Header>
        <Modal.Body>
          <Row className="g-2">
            <Col md={6}><Form.Label>Taşınmaz *</Form.Label><Form.Select value={createForm.propertyId} onChange={(e) => setCreateForm((s) => ({ ...s, propertyId: e.target.value }))}><option value="">Seçiniz</option>{properties.map((p: any) => <option key={p.id} value={p.id}>{p.title}</option>)}</Form.Select></Col>
            <Col md={6}><Form.Label>Tür</Form.Label><Form.Select value={createForm.propertyScope} onChange={(e) => setCreateForm((s) => ({ ...s, propertyScope: e.target.value }))}><option value="portfolio">Portföy</option><option value="customer">Müşteri</option></Form.Select></Col>
            <Col md={6}><Form.Label>Malik (Müşteri)</Form.Label><Form.Select value={createForm.ownerId} onChange={(e) => setCreateForm((s) => ({ ...s, ownerId: e.target.value }))}><option value="">Seçiniz</option>{customers.map((c: any) => <option key={c.id} value={c.id}>{c.adSoyad}</option>)}</Form.Select></Col>
            <Col md={6}><Form.Label>Malik (Serbest Metin)</Form.Label><Form.Control value={createForm.ownerName} onChange={(e) => setCreateForm((s) => ({ ...s, ownerName: e.target.value }))} /></Col>
            {!forceProcessKind ? (
              <Col md={4}><Form.Label>İşlem Tipi</Form.Label><Form.Select value={createForm.processKind} onChange={(e) => setCreateForm((s) => ({ ...s, processKind: e.target.value === 'IDARI' ? 'IDARI' : 'ICRA' }))}><option value="ICRA">İcra</option><option value="IDARI">İdari</option></Form.Select></Col>
            ) : null}
            <Col md={4}>
              <Form.Label>Kurum</Form.Label>
              <Form.Select value={createForm.institutionPreset} onChange={(e) => setCreateForm((s) => ({ ...s, institutionPreset: e.target.value }))}>
                <option value="">Seçiniz</option>
                <option value="VERGI_DAIRESI">Vergi Dairesi</option>
                <option value="SGK">SGK</option>
                <option value="BELEDIYE">Belediye</option>
                <option value="TAPU_MUDURLUGU">Tapu Müdürlüğü</option>
                <option value="BANKA">Banka</option>
                <option value="DIGER">Yeni Kurum...</option>
              </Form.Select>
            </Col>
            {createForm.institutionPreset === 'DIGER' ? (
              <Col md={4}><Form.Label>Yeni Kurum Adı</Form.Label><Form.Control value={createForm.institutionCustom} onChange={(e) => setCreateForm((s) => ({ ...s, institutionCustom: e.target.value }))} placeholder="Örn: X İl Müdürlüğü" /></Col>
            ) : null}
            <Col md={4}><Form.Label>Haciz Türü *</Form.Label><Form.Select value={createForm.lienType} onChange={(e) => setCreateForm((s) => ({ ...s, lienType: e.target.value }))}><option value="ICRA">İcra</option><option value="BANKA">Banka</option><option value="IPOTEK">İpotek</option><option value="VERGI">Vergi</option><option value="SGK">SGK</option><option value="MAHKEME">Mahkeme</option><option value="DIGER">Diğer</option></Form.Select></Col>
            {createForm.lienType === 'DIGER' ? (
              <Col md={8}>
                <Form.Label>Diğer ne?</Form.Label>
                <Form.Control
                  value={createForm.otherLienType}
                  onChange={(e) => setCreateForm((s) => ({ ...s, otherLienType: e.target.value }))}
                  placeholder="Örn: Belediye haczi, İhtiyati haciz"
                />
              </Col>
            ) : null}
            <Col md={4}><Form.Label>Alacaklı *</Form.Label><Form.Control value={createForm.creditorName} onChange={(e) => setCreateForm((s) => ({ ...s, creditorName: e.target.value }))} /></Col>
            <Col md={4}>
              <div className="d-flex align-items-center justify-content-between">
                <Form.Label>Alacaklı Cari</Form.Label>
                <Button size="sm" variant="link" className="p-0" onClick={() => setShowCreateCari(true)}>+ Cari Ekle</Button>
              </div>
              <Form.Select
                value={createForm.creditorCariId}
                onChange={(e) => {
                  const id = e.target.value
                  const picked = caris.find((c: any) => c.id === id)
                  setCreateForm((s) => ({ ...s, creditorCariId: id, creditorName: picked?.name || s.creditorName }))
                }}
              >
                <option value="">Seçiniz</option>
                {caris.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Check className="mt-4" type="checkbox" label="Kurumu cariye ekle" checked={createForm.addInstitutionAsCari} onChange={(e) => setCreateForm((s) => ({ ...s, addInstitutionAsCari: e.target.checked }))} />
            </Col>
            {createForm.addInstitutionAsCari ? (
              <>
                <Col md={4}><Form.Label>Kurum Telefon</Form.Label><Form.Control value={createForm.institutionPhone} onChange={(e) => setCreateForm((s) => ({ ...s, institutionPhone: e.target.value }))} /></Col>
                <Col md={4}><Form.Label>Kurum E-posta</Form.Label><Form.Control value={createForm.institutionEmail} onChange={(e) => setCreateForm((s) => ({ ...s, institutionEmail: e.target.value }))} /></Col>
              </>
            ) : null}
            <Col md={3}><Form.Label>Toplam Tutar</Form.Label><Form.Control type="number" step="0.01" value={createForm.totalAmount} onChange={(e) => setCreateForm((s) => ({ ...s, totalAmount: e.target.value }))} /></Col>
            <Col md={3}><Form.Label>Ödenen</Form.Label><Form.Control type="number" step="0.01" value={createForm.paidAmount} onChange={(e) => setCreateForm((s) => ({ ...s, paidAmount: e.target.value }))} /></Col>
            <Col md={2}><Form.Label>Öncelik</Form.Label><Form.Control type="number" min={1} value={createForm.priorityRank} onChange={(e) => setCreateForm((s) => ({ ...s, priorityRank: e.target.value }))} /></Col>
            <Col md={2}><Form.Label>Risk Skoru</Form.Label><Form.Control type="number" min={0} max={100} value={createForm.riskScore} onChange={(e) => setCreateForm((s) => ({ ...s, riskScore: e.target.value }))} /></Col>
            <Col md={2}><Form.Check className="mt-4" type="checkbox" label="Satışa Engel" checked={createForm.isBlockingSale} onChange={(e) => setCreateForm((s) => ({ ...s, isBlockingSale: e.target.checked }))} /></Col>
            <Col md={4}><Form.Label>Haciz Tarihi</Form.Label><Form.Control type="date" value={createForm.lienDate} onChange={(e) => setCreateForm((s) => ({ ...s, lienDate: e.target.value }))} /></Col>
            <Col md={4}><Form.Label>Tebligat Tarihi</Form.Label><Form.Control type="date" value={createForm.notificationDate} onChange={(e) => setCreateForm((s) => ({ ...s, notificationDate: e.target.value }))} /></Col>
            <Col md={4}><Form.Label>Dosya No</Form.Label><Form.Control value={createForm.fileNo} onChange={(e) => setCreateForm((s) => ({ ...s, fileNo: e.target.value }))} /></Col>
            <Col md={4}><Form.Label>Tahmini Sonuç</Form.Label><Form.Control type="date" value={createForm.estimatedResolveAt} onChange={(e) => setCreateForm((s) => ({ ...s, estimatedResolveAt: e.target.value }))} /></Col>
            <Col md={4}><Form.Label>Şirket</Form.Label><Form.Control value={createForm.companyId} onChange={(e) => setCreateForm((s) => ({ ...s, companyId: e.target.value }))} placeholder="Company ID" /></Col>
            <Col md={12}><Form.Label>Not</Form.Label><Form.Control as="textarea" rows={3} value={createForm.notes} onChange={(e) => setCreateForm((s) => ({ ...s, notes: e.target.value }))} /></Col>
          </Row>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowCreate(false)}>Vazgeç</Button><Button disabled={saving} onClick={createRecord}>Kaydet</Button></Modal.Footer>
      </Modal>

      <Modal show={showPayment} onHide={() => setShowPayment(false)}>
        <Modal.Header closeButton><Modal.Title>Ödeme Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2"><Form.Label>Hesap</Form.Label><Form.Select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}><option value="">Seçiniz</option>{accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Tutar</Form.Label><Form.Control type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></Form.Group>
          <Form.Group><Form.Label>Not</Form.Label><Form.Control value={noteText} onChange={(e) => setNoteText(e.target.value)} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowPayment(false)}>Vazgeç</Button><Button disabled={saving} onClick={() => runAction({ action: 'ADD_PAYMENT', amount: Number(payAmount), accountId: payAccountId, note: noteText })}>Kaydet</Button></Modal.Footer>
      </Modal>

      <Modal show={showNote} onHide={() => setShowNote(false)}>
        <Modal.Header closeButton><Modal.Title>Not / Aşama Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2"><Form.Label>Yapan Kullanıcı</Form.Label><Form.Control value={noteActor} onChange={(e) => setNoteActor(e.target.value)} placeholder="Örn: Operasyon Uzmanı" /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Görüşme / Not Açıklaması</Form.Label><Form.Control as="textarea" rows={4} value={noteText} onChange={(e) => setNoteText(e.target.value)} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowNote(false)}>Vazgeç</Button><Button disabled={saving} onClick={() => runAction({ action: 'ADD_NOTE', note: `${noteText}${noteActor ? ` | Kullanıcı: ${noteActor}` : ''}` })}>Ekle</Button></Modal.Footer>
      </Modal>

      <Modal show={showStage} onHide={() => setShowStage(false)}>
        <Modal.Header closeButton><Modal.Title>Yeni Aşama Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Aşama</Form.Label>
            <Form.Select value={stageType} onChange={(e) => setStageType(e.target.value)}>
              <option value="STARTED">Başlatıldı</option>
              <option value="DOC_PREP">Evrak Hazırlık</option>
              <option value="APPLICATION_SENT">Başvuru Yapıldı</option>
              <option value="IN_REVIEW">İncelemede</option>
              <option value="PENDING_APPROVAL">Onay/Ret</option>
              <option value="RELEASED">Kaldırıldı</option>
              <option value="REJECTED">Ret</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2"><Form.Label>Hedef Tarih (deadline)</Form.Label><Form.Control type="date" value={stageDeadline} onChange={(e) => setStageDeadline(e.target.value)} /></Form.Group>
          <Form.Group className="mb-2"><Form.Label>Sorumlu Kişi</Form.Label><Form.Control value={stageResponsible} onChange={(e) => setStageResponsible(e.target.value)} /></Form.Group>
          <Form.Group><Form.Label>Açıklama</Form.Label><Form.Control as="textarea" rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} /></Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowStage(false)}>Vazgeç</Button><Button disabled={saving} onClick={() => runAction({ action: 'ADD_STAGE', stage: stageType, deadline: stageDeadline || null, responsible: stageResponsible || null, note: noteText || null })}>Kaydet</Button></Modal.Footer>
      </Modal>

      <Modal show={showClose} onHide={() => setShowClose(false)}>
        <Modal.Header closeButton><Modal.Title>Süreci Kapat</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Sonuç</Form.Label>
            <Form.Select value={closeResult} onChange={(e) => setCloseResult(e.target.value)}>
              <option value="KALDIRILDI">Kaldırıldı</option>
              <option value="RET">Ret</option>
              <option value="YAPILANDIRMA">Yapılandırma ile çözüldü</option>
              <option value="IPTAL">İptal</option>
            </Form.Select>
          </Form.Group>
          <Form.Group>
            <Form.Label>Not</Form.Label>
            <Form.Control as="textarea" rows={3} value={closeResultNote} onChange={(e) => setCloseResultNote(e.target.value)} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowClose(false)}>Vazgeç</Button><Button variant="danger" disabled={saving} onClick={() => runAction({ action: 'CLOSE_PROCESS', result: closeResult, resultNote: closeResultNote || null, note: noteText })}>Kapat</Button></Modal.Footer>
      </Modal>

      <Modal show={showCreateCari} onHide={() => setShowCreateCari(false)}>
        <Modal.Header closeButton><Modal.Title>Yeni Alacaklı Cari</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Unvan / Ad *</Form.Label>
            <Form.Control value={newCariName} onChange={(e) => setNewCariName(e.target.value)} placeholder="Örn: X Bankası A.Ş." />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Telefon</Form.Label>
            <Form.Control value={newCariPhone} onChange={(e) => setNewCariPhone(e.target.value)} />
          </Form.Group>
          <Form.Group>
            <Form.Label>E-posta</Form.Label>
            <Form.Control value={newCariEmail} onChange={(e) => setNewCariEmail(e.target.value)} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCreateCari(false)}>Vazgeç</Button>
          <Button disabled={saving} onClick={createCariQuick}>Cariyi Ekle</Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
