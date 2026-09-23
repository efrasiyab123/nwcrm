'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Card, Form, Modal, Table, Tab, Tabs } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_OPTIONS = ['DRAFT', 'READY_FOR_NOTARY', 'SENT', 'DELIVERED', 'RETURNED', 'PAYMENT_RECEIVED', 'LEGAL_PROCESS_STARTED', 'CLOSED']
const PROCESS_TYPE_OPTIONS = ['KIRA_ODEME_IHTARI', 'TAHLIYE_IHTARI', 'FESIH_BILDIRIMI', 'KIRA_ARTIS_BILDIRIMI', 'BORC_BILDIRIMI', 'DIGER']
const DOC_TYPES: Record<string, string> = {
  IHTAR_METNI: 'İhtar Metni PDF',
  NOTER_ONAYLI: 'Noter Onaylı Belge',
  TEBLIGAT_BELGESI: 'Tebligat Belgesi',
  TESLIM_TUTANAGI: 'Teslim Tutanağı',
  IADE_BELGESI: 'İade Belgesi',
  ODEME_DEKONTU: 'Ödeme Dekontu',
  DIGER: 'Diğer',
}

function money(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n || 0)
}

function statusBadge(status: string) {
  if (status === 'PAYMENT_RECEIVED') return 'success'
  if (status === 'LEGAL_PROCESS_STARTED') return 'danger'
  if (status === 'DELIVERED' || status === 'SENT') return 'warning'
  if (status === 'CLOSED') return 'secondary'
  return 'info'
}

export default function NoterView() {
  const [loading, setLoading] = useState(true)
  const [list, setList] = useState<any[]>([])
  const [suggested, setSuggested] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [leases, setLeases] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [q, setQ] = useState('')
  const [qInput, setQInput] = useState('')
  const [status, setStatus] = useState('')
  const [activeTab, setActiveTab] = useState('suggested')
  const [showCreate, setShowCreate] = useState(false)
  const [prefillLeaseId, setPrefillLeaseId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)

  const reload = () => {
    setLoading(true)
    const p = new URLSearchParams()
    if (q.trim()) p.set('q', q.trim())
    if (status) p.set('status', status)
    p.set('tab', activeTab === 'suggested' ? 'SUGGESTED' : 'LIST')
    fetch(`/api/kira/noter?${p.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setList(Array.isArray(d?.list) ? d.list : [])
        setSuggested(Array.isArray(d?.suggested) ? d.suggested : [])
      })
      .catch(() => {
        setList([])
        setSuggested([])
      })
      .finally(() => setLoading(false))
  }

  const loadStatic = () => {
    fetch('/api/kira/noter/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)).catch(() => {})
    fetch('/api/kira/kontratlar').then((r) => r.json()).then((d) => setLeases(Array.isArray(d) ? d : [])).catch(() => setLeases([]))
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : [])).catch(() => setUsers([]))
    fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : [])).catch(() => setAccounts([]))
  }

  useEffect(() => {
    const t = setTimeout(() => setQ(qInput), 350)
    return () => clearTimeout(t)
  }, [qInput])
  useEffect(() => { reload() }, [q, status, activeTab])
  useEffect(() => { loadStatic() }, [])

  const activeDocs = useMemo(() => list.flatMap((x) => (x.documents || []).map((d: any) => ({ ...d, process: x }))), [list])

  const openFromSuggested = (row: any) => {
    const lease = leases.find((x) => x.id === row.leaseContract?.id)
    if (!lease) return toast.error('Sözleşme bulunamadı')
    setPrefillLeaseId(lease.id)
    setShowCreate(true)
  }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            <strong>NOTER İŞLEMLERİ</strong> — İhtar, fesih ve resmi tebligat süreçlerinin hukuki risk, tahsilat baskısı ve delil arşivi ile birlikte yönetimi.
          </p>
          {stats && (
            <div className="row g-2 mb-3">
              <div className="col-6 col-md"><Card className="border-primary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Bu Ay Çekilen İhtar</div><div className="fw-bold">{stats.thisMonthNotices}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Gecikmeli Kiracı</div><div className="fw-bold">{stats.delayedTenants}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-success bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Tahsilata Dönüş (%)</div><div className="fw-bold">%{stats.postNoticeCollectionRate || 0}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-warning bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Dava Sürecine Geçen</div><div className="fw-bold">{stats.legalStartedCount}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-secondary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Açık Hukuki Risk</div><div className="fw-bold">{stats.openRiskFiles}</div></Card.Body></Card></div>
            </div>
          )}
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4"><Form.Label className="small">Ara</Form.Label><Form.Control size="sm" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Taşınmaz, sözleşme, kiracı, noter..." /></div>
            <div className="col-12 col-md-3"><Form.Label className="small">Durum</Form.Label><Form.Select size="sm" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Tümü</option>{STATUS_OPTIONS.map((x) => <option key={x} value={x}>{x}</option>)}</Form.Select></div>
            <div className="col-12 col-md-auto"><Button size="sm" variant="outline-secondary" onClick={() => { setQInput(''); setStatus('') }}>Temizle</Button></div>
            <div className="col-12 col-md-auto ms-md-auto"><Button size="sm" onClick={() => setShowCreate(true)}>+ Yeni Noter İşlemi</Button></div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body>
          <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'suggested')}>
            <Tab eventKey="suggested" title={`İhtar Çekilecek (${suggested.length})`}>
              <div className="table-responsive mt-3">
                <Table size="sm">
                  <thead><tr><th>Taşınmaz</th><th>Kiracı</th><th>Malik</th><th>Sözleşme</th><th>Borç</th><th>Gecikme</th><th>Sebep</th><th>Önerilen Tür</th><th></th></tr></thead>
                  <tbody>
                    {loading && <tr><td colSpan={9} className="text-muted">Yükleniyor...</td></tr>}
                    {!loading && suggested.length === 0 && <tr><td colSpan={9} className="text-muted">İhtar önerisi yok.</td></tr>}
                    {suggested.map((r, i) => (
                      <tr key={`${r.leaseContract?.id}_${i}`}>
                        <td>{r.property?.title || '—'}</td>
                        <td>{r.tenantCari?.name || '—'}</td>
                        <td>{r.landlordCari?.name || '—'}</td>
                        <td>{r.leaseContract?.contractNo || '—'}</td>
                        <td>{money(Number(r.debtAmount || 0))}</td>
                        <td>{r.delayDays || 0} gün</td>
                        <td>{Array.isArray(r.reasons) ? r.reasons.join(', ') : '—'}</td>
                        <td>{r.suggestedNoticeType || '—'}</td>
                        <td><Button size="sm" variant="outline-primary" onClick={() => openFromSuggested(r)}>Noter Kaydı Aç</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </Tab>

            <Tab eventKey="sent" title={`İhtar Çekilen (${list.length})`}>
              <div className="table-responsive mt-3">
                <Table size="sm">
                  <thead><tr><th>Tarih</th><th>Taşınmaz</th><th>Sözleşme</th><th>Tür</th><th>Yevmiye</th><th>Borç</th><th>Durum</th><th></th></tr></thead>
                  <tbody>
                    {loading && <tr><td colSpan={8} className="text-muted">Yükleniyor...</td></tr>}
                    {!loading && list.length === 0 && <tr><td colSpan={8} className="text-muted">Kayıt yok.</td></tr>}
                    {list.map((r) => (
                      <tr key={r.id}>
                        <td>{r.noticeDate ? new Date(r.noticeDate).toLocaleDateString('tr-TR') : '—'}</td>
                        <td>{r.property?.title || '—'}</td>
                        <td>{r.leaseContract?.contractNo || '—'}</td>
                        <td>{r.processType}</td>
                        <td>{r.journalNo || '—'}</td>
                        <td>{money(Number(r.debtAmount || 0), r.leaseContract?.currency || 'TRY')}</td>
                        <td><Badge bg={statusBadge(r.status)}>{r.status}</Badge></td>
                        <td><Button size="sm" variant="outline-primary" onClick={() => setDetailId(r.id)}>Detay</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </Tab>

            <Tab eventKey="tracking" title="Noter Süreç Takibi">
              <div className="mt-3">
                {list.length === 0 ? <p className="text-muted">Kayıt yok.</p> : (
                  <div className="d-flex flex-column gap-2">
                    {list.map((r) => (
                      <Card key={r.id} className="border-light bg-light">
                        <Card.Body className="py-2">
                          <div className="d-flex flex-wrap gap-2 align-items-center">
                            <strong>{r.property?.title || '—'}</strong>
                            <span className="text-muted">| {r.leaseContract?.contractNo || '—'}</span>
                            <Badge bg={statusBadge(r.status)}>{r.status}</Badge>
                            {r.legalEligible ? <Badge bg="danger">Dava Sürecine Uygun</Badge> : null}
                            <span className="small text-muted">Borç: {money(Number(r.debtAmount || 0), r.leaseContract?.currency || 'TRY')}</span>
                            <Button size="sm" variant="outline-primary" className="ms-auto" onClick={() => setDetailId(r.id)}>Yönet</Button>
                          </div>
                        </Card.Body>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </Tab>

            <Tab eventKey="documents" title={`Belgeler (${activeDocs.length})`}>
              <div className="table-responsive mt-3">
                <Table size="sm">
                  <thead><tr><th>Dosya</th><th>Tür</th><th>Süreç</th><th>v</th><th></th></tr></thead>
                  <tbody>
                    {activeDocs.length === 0 && <tr><td colSpan={5} className="text-muted">Belge yok.</td></tr>}
                    {activeDocs.map((d) => (
                      <tr key={d.id}>
                        <td>{d.originalFileName}</td>
                        <td>{DOC_TYPES[d.docType] || d.docType}</td>
                        <td>{d.process?.leaseContract?.contractNo || '—'}</td>
                        <td>{d.versionNumber}</td>
                        <td><a href={`/api/kira/noter-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </Tab>

            <Tab eventKey="reports" title="Raporlama">
              <div className="row g-3 mt-1">
                <div className="col-12 col-lg-6">
                  <Card className="bg-light border-0">
                    <Card.Body>
                      <h6 className="mb-2">İhtar Türüne Göre Dağılım</h6>
                      {stats?.byType?.length ? stats.byType.map((x: any) => <div key={x.processType} className="small d-flex justify-content-between"><span>{x.processType}</span><strong>{x.count}</strong></div>) : <p className="text-muted small mb-0">Kayıt yok.</p>}
                    </Card.Body>
                  </Card>
                </div>
                <div className="col-12 col-lg-6">
                  <Card className="bg-light border-0">
                    <Card.Body>
                      <h6 className="mb-2">Kiracı Bazlı Tekrar Eden İhtar</h6>
                      {stats?.recurringTenants?.length ? stats.recurringTenants.map((x: any) => <div key={x.tenantCariId} className="small d-flex justify-content-between"><span>{x.tenantName}</span><strong>{x.count}</strong></div>) : <p className="text-muted small mb-0">Kayıt yok.</p>}
                    </Card.Body>
                  </Card>
                </div>
                <div className="col-12">
                  <Card className="bg-light border-0">
                    <Card.Body className="small">
                      <strong>Ortalama ödeme süresi:</strong> {stats?.avgPaymentDays || 0} gün
                    </Card.Body>
                  </Card>
                </div>
              </div>
            </Tab>
          </Tabs>
        </Card.Body>
      </Card>

      <NotaryCreateModal
        show={showCreate}
        initialLeaseId={prefillLeaseId}
        leases={leases}
        users={users}
        onClose={() => { setShowCreate(false); setPrefillLeaseId(null) }}
        onSaved={() => { setShowCreate(false); setPrefillLeaseId(null); reload(); loadStatic() }}
      />

      {detailId ? (
        <NotaryDetailModal
          id={detailId}
          users={users}
          accounts={accounts}
          onClose={() => setDetailId(null)}
          onSaved={() => { setDetailId(null); reload(); loadStatic() }}
        />
      ) : null}
    </>
  )
}

function NotaryCreateModal({ show, initialLeaseId, leases, users, onClose, onSaved }: any) {
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<any>({
    leaseContractId: '',
    processType: 'KIRA_ODEME_IHTARI',
    noticeDate: new Date().toISOString().slice(0, 10),
    status: 'DRAFT',
    deliveryMethod: 'NOTER_TEBLIGI',
    debtAmount: '',
    lastPaymentDueDays: '30',
    periodStartDate: new Date().toISOString().slice(0, 10),
    warningReason: 'RENT_DELAY_30_PLUS',
    noticeContent: '',
    legalBasis: '',
    responsibleUserId: '',
    notaryName: '',
    journalNo: '',
  })

  const selectedLease = useMemo(() => leases.find((x: any) => x.id === form.leaseContractId), [leases, form.leaseContractId])
  useEffect(() => {
    if (!show) return
    if (initialLeaseId) setForm((s: any) => ({ ...s, leaseContractId: initialLeaseId }))
  }, [show, initialLeaseId])

  const update = (k: string, v: any) => setForm((s: any) => ({ ...s, [k]: v }))

  const submit = async () => {
    if (!form.leaseContractId) return toast.error('Sözleşme seçin')
    setSaving(true)
    try {
      const payload = {
        ...form,
        tenantCariId: selectedLease?.tenantCariId,
        landlordCariId: selectedLease?.landlordCariId,
      }
      const res = await fetch('/api/kira/noter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Kayıt oluşturulamadı')
      toast.success('Noter süreci oluşturuldu')
      onSaved()
    } catch (err: any) {
      toast.error(err?.message || 'Kayıt oluşturulamadı')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal show={show} onHide={onClose} size="lg" scrollable>
      <Modal.Header closeButton><Modal.Title>Yeni Noter İşlemi</Modal.Title></Modal.Header>
      <Modal.Body>
        <div className="row g-2">
          <div className="col-12"><Form.Label>Sözleşme *</Form.Label><Form.Select value={form.leaseContractId} onChange={(e) => update('leaseContractId', e.target.value)}><option value="">Seçiniz</option>{leases.map((x: any) => <option key={x.id} value={x.id}>{x.contractNo} - {x.property?.title || 'Taşınmaz'}</option>)}</Form.Select></div>
          <div className="col-md-4"><Form.Label>İşlem Türü</Form.Label><Form.Select value={form.processType} onChange={(e) => update('processType', e.target.value)}>{PROCESS_TYPE_OPTIONS.map((x) => <option key={x} value={x}>{x}</option>)}</Form.Select></div>
          <div className="col-md-4"><Form.Label>İhtar Tarihi</Form.Label><Form.Control type="date" value={form.noticeDate} onChange={(e) => update('noticeDate', e.target.value)} /></div>
          <div className="col-md-4"><Form.Label>Durum</Form.Label><Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>{STATUS_OPTIONS.map((x) => <option key={x} value={x}>{x}</option>)}</Form.Select></div>
          <div className="col-md-6"><Form.Label>Noter Adı</Form.Label><Form.Control value={form.notaryName} onChange={(e) => update('notaryName', e.target.value)} /></div>
          <div className="col-md-6"><Form.Label>Yevmiye No</Form.Label><Form.Control value={form.journalNo} onChange={(e) => update('journalNo', e.target.value)} /></div>
          <div className="col-md-4"><Form.Label>Tebligat Türü</Form.Label><Form.Select value={form.deliveryMethod} onChange={(e) => update('deliveryMethod', e.target.value)}><option value="NOTER_TEBLIGI">Noter Tebliği</option><option value="IADELI_TAAHHUTLU">İadeli Taahhütlü</option><option value="DIGER">Diğer</option></Form.Select></div>
          <div className="col-md-4"><Form.Label>Borç Tutarı</Form.Label><Form.Control type="number" step="0.01" value={form.debtAmount} onChange={(e) => update('debtAmount', e.target.value)} /></div>
          <div className="col-md-4"><Form.Label>Son Ödeme Süresi (gün)</Form.Label><Form.Control type="number" value={form.lastPaymentDueDays} onChange={(e) => update('lastPaymentDueDays', e.target.value)} /></div>
          <div className="col-md-6"><Form.Label>Süre Başlangıç Tarihi</Form.Label><Form.Control type="date" value={form.periodStartDate} onChange={(e) => update('periodStartDate', e.target.value)} /></div>
          <div className="col-md-6"><Form.Label>Sorumlu Personel</Form.Label><Form.Select value={form.responsibleUserId} onChange={(e) => update('responsibleUserId', e.target.value)}><option value="">Seçiniz</option>{users.map((u: any) => <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>)}</Form.Select></div>
          <div className="col-md-12"><Form.Label>İhtar Sebebi</Form.Label><Form.Control value={form.warningReason} onChange={(e) => update('warningReason', e.target.value)} /></div>
          <div className="col-md-12"><Form.Label>İhtar Metni (Rich Text yerine düz metin)</Form.Label><Form.Control as="textarea" rows={4} value={form.noticeContent} onChange={(e) => update('noticeContent', e.target.value)} /></div>
          <div className="col-md-12"><Form.Label>Hukuki Dayanak</Form.Label><Form.Control as="textarea" rows={2} value={form.legalBasis} onChange={(e) => update('legalBasis', e.target.value)} /></div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Kapat</Button>
        <Button onClick={submit} disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </Modal.Footer>
    </Modal>
  )
}

function NotaryDetailModal({ id, users, accounts, onClose, onSaved }: any) {
  const [detail, setDetail] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [docType, setDocType] = useState('IHTAR_METNI')
  const [uploading, setUploading] = useState(false)
  const [pay, setPay] = useState({ accountId: '', collectedAmount: '', penaltyAmount: '' })
  const fileRef = useRef<HTMLInputElement>(null)

  const load = () => {
    setLoading(true)
    fetch(`/api/kira/noter/${id}`).then((r) => r.json()).then((d) => setDetail(d?.error ? null : d)).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [id])

  const patch = async (payload: any) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/kira/noter/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Güncelleme başarısız')
      toast.success('Güncellendi')
      load()
    } catch (err: any) {
      toast.error(err?.message || 'Güncellenemedi')
    } finally {
      setSaving(false)
    }
  }

  const uploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') return toast.error('Sadece PDF kabul edilir')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('docType', docType)
      const res = await fetch(`/api/kira/noter/${id}/documents`, { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Belge yüklenemedi')
      toast.success('Belge yüklendi')
      load()
    } catch (err: any) {
      toast.error(err?.message || 'Belge yüklenemedi')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const collectPayment = async () => {
    if (!pay.accountId) return toast.error('Hesap seçin')
    const collectedAmount = Number(pay.collectedAmount || 0)
    const penaltyAmount = Number(pay.penaltyAmount || 0)
    if (collectedAmount <= 0 && penaltyAmount <= 0) return toast.error('Tutar girin')
    try {
      const res = await fetch(`/api/kira/noter/${id}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: pay.accountId, collectedAmount, penaltyAmount }),
      })
      const data = await res.json()
      if (!res.ok || data?.error) throw new Error(data?.error || 'Tahsilat işlenemedi')
      toast.success('Tahsilat işlendi')
      onSaved()
    } catch (err: any) {
      toast.error(err?.message || 'Tahsilat işlenemedi')
    }
  }

  return (
    <Modal show onHide={onClose} size="xl" scrollable>
      <Modal.Header closeButton><Modal.Title>Noter Süreç Detayı</Modal.Title></Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && !detail && <p className="text-danger">Kayıt alınamadı.</p>}
        {!loading && detail && (
          <>
            <div className="row g-2 mb-3">
              <div className="col-md-4"><strong>Taşınmaz:</strong> {detail.property?.title || '—'}</div>
              <div className="col-md-3"><strong>Sözleşme:</strong> {detail.leaseContract?.contractNo || '—'}</div>
              <div className="col-md-3"><strong>Kiracı:</strong> {detail.tenantCari?.name || '—'}</div>
              <div className="col-md-2"><Badge bg={statusBadge(detail.status)}>{detail.status}</Badge></div>
            </div>

            <h6 className="text-muted">Durum ve Hukuki Takip</h6>
            <div className="row g-2 align-items-end mb-3">
              <div className="col-md-3"><Form.Label>Durum</Form.Label><Form.Select defaultValue={detail.status} onChange={(e) => patch({ status: e.target.value })}>{STATUS_OPTIONS.map((x) => <option key={x} value={x}>{x}</option>)}</Form.Select></div>
              <div className="col-md-3"><Form.Label>Sorumlu Personel</Form.Label><Form.Select defaultValue={detail.responsibleUserId || ''} onChange={(e) => patch({ responsibleUserId: e.target.value || null })}><option value="">Seçiniz</option>{users.map((u: any) => <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>)}</Form.Select></div>
              <div className="col-md-6"><Form.Label>Hukuki Dayanak</Form.Label><Form.Control defaultValue={detail.legalBasis || ''} onBlur={(e) => patch({ legalBasis: e.target.value })} /></div>
            </div>
            {detail.legalEligible ? <div className="alert alert-danger py-2">Süre dolmuş ve ödeme yok: dava sürecine uygun uyarısı aktif.</div> : null}

            <h6 className="text-muted">Tahsilat / Finans Entegrasyonu</h6>
            <div className="row g-2 align-items-end mb-3">
              <div className="col-md-3"><Form.Label>Hesap</Form.Label><Form.Select value={pay.accountId} onChange={(e) => setPay((s) => ({ ...s, accountId: e.target.value }))}><option value="">Seçiniz</option>{accounts.map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>)}</Form.Select></div>
              <div className="col-md-3"><Form.Label>Tahsil Edilen</Form.Label><Form.Control type="number" step="0.01" value={pay.collectedAmount} onChange={(e) => setPay((s) => ({ ...s, collectedAmount: e.target.value }))} /></div>
              <div className="col-md-3"><Form.Label>Gecikme Cezası</Form.Label><Form.Control type="number" step="0.01" value={pay.penaltyAmount} onChange={(e) => setPay((s) => ({ ...s, penaltyAmount: e.target.value }))} /></div>
              <div className="col-md-3"><Button className="w-100" onClick={collectPayment}>Tahsilatı İşle</Button></div>
            </div>
            <div className="small text-muted mb-3">
              Toplam borç: {money(Number(detail.debtAmount || 0), detail.leaseContract?.currency || 'TRY')} | Toplam tahsilat: {money(Number(detail.collectedAmount || 0), detail.leaseContract?.currency || 'TRY')} | Ceza: {money(Number(detail.penaltyAmount || 0), detail.leaseContract?.currency || 'TRY')}
            </div>

            <h6 className="text-muted">Belgeler (PDF / Versiyonlama)</h6>
            <div className="d-flex gap-2 align-items-center mb-2">
              <Form.Select size="sm" style={{ width: 'auto' }} value={docType} onChange={(e) => setDocType(e.target.value)}>
                {Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
              <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? 'Yükleniyor...' : 'PDF Yükle'}</Button>
              <input ref={fileRef} type="file" accept="application/pdf" className="d-none" onChange={uploadDoc} />
            </div>
            <div className="table-responsive">
              <Table size="sm">
                <thead><tr><th>Tür</th><th>Dosya</th><th>v</th><th>Tarih</th><th></th></tr></thead>
                <tbody>
                  {(detail.documents || []).filter((d: any) => d.isActiveVersion).length === 0 ? <tr><td colSpan={5} className="text-muted">Belge yok.</td></tr> : null}
                  {(detail.documents || []).filter((d: any) => d.isActiveVersion).map((d: any) => (
                    <tr key={d.id}>
                      <td>{DOC_TYPES[d.docType] || d.docType}</td>
                      <td>{d.originalFileName}</td>
                      <td>{d.versionNumber}</td>
                      <td>{new Date(d.uploadedAt).toLocaleDateString('tr-TR')}</td>
                      <td><a href={`/api/kira/noter-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Kapat</Button>
        <Button variant="primary" disabled={saving} onClick={onSaved}>Listeye Dön</Button>
      </Modal.Footer>
    </Modal>
  )
}
