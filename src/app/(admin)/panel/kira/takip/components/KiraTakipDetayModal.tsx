'use client'

import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Col, Form, Modal, Nav, Row, Tab, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

function fmt(n: number, c = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: c, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Props = {
  trackingId: string
  onClose: () => void
  onRefresh: () => void
}

export default function KiraTakipDetayModal({ trackingId, onClose, onRefresh }: Props) {
  const [activeTab, setActiveTab] = useState('abonelik')
  const [detail, setDetail] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [caris, setCaris] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [uploadingSubId, setUploadingSubId] = useState<string | null>(null)
  const subFileRef = useRef<HTMLInputElement | null>(null)
  const [subDocType, setSubDocType] = useState('TRANSFER_FORM')
  const siteFileRef = useRef<HTMLInputElement | null>(null)
  const [siteDocType, setSiteDocType] = useState('MANAGEMENT_DECISION')

  const [newSub, setNewSub] = useState({
    subscriptionType: 'ELECTRIC',
    providerName: '',
    subscriptionNo: '',
    installationNo: '',
    meterNo: '',
    transferStatus: 'PENDING_TRANSFER',
    transferDate: '',
    oldSubscriberCariId: '',
    newSubscriberCariId: '',
    depositStatus: 'NONE',
    depositAmount: '',
    lastInvoiceDate: '',
    lastInvoiceAmount: '',
    hasDebt: false,
    debtAmount: '',
    notes: '',
  })
  const [newCollection, setNewCollection] = useState({ period: '', expectedAmount: '' })
  const [payments, setPayments] = useState<Record<string, { amount: string; accountId: string; penaltyDailyRate: string; paymentDate: string; description: string; receiptId: string }>>({})
  const [siteForm, setSiteForm] = useState({ siteVarMi: false, siteAdi: '', yoneticiAdi: '', yoneticiTelefon: '', yonetimEmail: '', aidatSorumlusu: 'TENANT', aylikAidatTutari: '', odemeGunu: '', gecikmeUyarisi: true })
  const [newDue, setNewDue] = useState({ period: '', expectedDue: '' })

  const load = () => {
    setLoading(true)
    fetch(`/api/kira/takip/${trackingId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) {
          setDetail(d)
          const st = d.siteTrackings?.[0]
          if (st) setSiteForm({
            siteVarMi: !!st.siteVarMi,
            siteAdi: st.siteAdi || '',
            yoneticiAdi: st.yoneticiAdi || '',
            yoneticiTelefon: st.yoneticiTelefon || '',
            yonetimEmail: st.yonetimEmail || '',
            aidatSorumlusu: st.aidatSorumlusu || 'TENANT',
            aylikAidatTutari: st.aylikAidatTutari != null ? String(st.aylikAidatTutari) : '',
            odemeGunu: st.odemeGunu != null ? String(st.odemeGunu) : '',
            gecikmeUyarisi: st.gecikmeUyarisi ?? true,
          })
        }
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [trackingId])
  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
    fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : []))
  }, [])

  const saveChecklist = (key: string, value: boolean) => {
    fetch(`/api/kira/takip/${trackingId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [key]: value }) })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); load(); onRefresh() })
      .catch((e) => toast.error(e?.message || 'Kaydedilemedi'))
  }

  const addSubscription = () => {
    fetch(`/api/kira/takip/${trackingId}/subscriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newSub,
        transferDate: newSub.transferDate || null,
        oldSubscriberCariId: newSub.oldSubscriberCariId || null,
        newSubscriberCariId: newSub.newSubscriberCariId || null,
        depositAmount: newSub.depositAmount ? Number(newSub.depositAmount) : null,
        lastInvoiceDate: newSub.lastInvoiceDate || null,
        lastInvoiceAmount: newSub.lastInvoiceAmount ? Number(newSub.lastInvoiceAmount) : null,
        debtAmount: newSub.debtAmount ? Number(newSub.debtAmount) : null,
      }),
    })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Abonelik eklendi'); setNewSub({ subscriptionType: 'ELECTRIC', providerName: '', subscriptionNo: '', installationNo: '', meterNo: '', transferStatus: 'PENDING_TRANSFER', transferDate: '', oldSubscriberCariId: '', newSubscriberCariId: '', depositStatus: 'NONE', depositAmount: '', lastInvoiceDate: '', lastInvoiceAmount: '', hasDebt: false, debtAmount: '', notes: '' }); load(); onRefresh() })
      .catch((e) => toast.error(e?.message || 'Eklenemedi'))
  }

  const uploadSubscriptionDoc = (subId: string, file: File | null) => {
    if (!file) return
    if (file.type !== 'application/pdf') return toast.error('Sadece PDF')
    const fd = new FormData()
    fd.append('file', file)
    fd.append('docType', subDocType)
    setUploadingSubId(subId)
    fetch(`/api/kira/takip/${trackingId}/subscriptions/${subId}/documents`, { method: 'POST', body: fd })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Belge yüklendi'); load() })
      .catch((e) => toast.error(e?.message || 'Yüklenemedi'))
      .finally(() => setUploadingSubId(null))
  }

  const addCollection = () => {
    fetch(`/api/kira/takip/${trackingId}/collections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ period: newCollection.period || null, expectedAmount: newCollection.expectedAmount ? Number(newCollection.expectedAmount) : null }),
    })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Beklenen tahsilat eklendi'); setNewCollection({ period: '', expectedAmount: '' }); load(); onRefresh() })
      .catch((e) => toast.error(e?.message || 'Eklenemedi'))
  }

  const payCollection = (collectionId: string) => {
    const p = payments[collectionId] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }
    fetch(`/api/kira/takip/${trackingId}/collections/${collectionId}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Number(p.amount || 0),
        accountId: p.accountId || null,
        penaltyDailyRate: p.penaltyDailyRate ? Number(p.penaltyDailyRate) : null,
        paymentDate: p.paymentDate || null,
        description: p.description || null,
        linkedReceiptId: p.receiptId || null,
      }),
    })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Tahsilat işlendi'); load(); onRefresh() })
      .catch((e) => toast.error(e?.message || 'Tahsilat hatası'))
  }

  const saveSiteCard = () => {
    fetch(`/api/kira/takip/${trackingId}/site`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...siteForm,
        aylikAidatTutari: siteForm.aylikAidatTutari ? Number(siteForm.aylikAidatTutari) : null,
        odemeGunu: siteForm.odemeGunu ? Number(siteForm.odemeGunu) : null,
      }),
    })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Site kartı güncellendi'); load(); onRefresh() })
      .catch((e) => toast.error(e?.message || 'Kaydedilemedi'))
  }

  const addDue = () => {
    fetch(`/api/kira/takip/${trackingId}/site/dues`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ period: newDue.period || null, expectedDue: newDue.expectedDue ? Number(newDue.expectedDue) : null }),
    })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Aidat kaydı eklendi'); setNewDue({ period: '', expectedDue: '' }); load(); onRefresh() })
      .catch((e) => toast.error(e?.message || 'Eklenemedi'))
  }

  const payDue = (dueId: string) => {
    const key = `due_${dueId}`
    const p = payments[key] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }
    fetch(`/api/kira/takip/${trackingId}/site/dues/${dueId}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paidAmount: Number(p.amount || 0), accountId: p.accountId || null, landlordPays: true }),
    })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Aidat ödemesi kaydedildi'); load(); onRefresh() })
      .catch((e) => toast.error(e?.message || 'Ödeme hatası'))
  }

  const uploadSiteDoc = (file: File | null) => {
    if (!file) return
    if (file.type !== 'application/pdf') return toast.error('Sadece PDF')
    const fd = new FormData()
    fd.append('file', file)
    fd.append('docType', siteDocType)
    fetch(`/api/kira/takip/${trackingId}/site/documents`, { method: 'POST', body: fd })
      .then((r) => r.json()).then((d) => { if (d.error) throw new Error(d.error); toast.success('Site belgesi yüklendi'); load() })
      .catch((e) => toast.error(e?.message || 'Yüklenemedi'))
  }

  return (
    <Modal show onHide={onClose} size="xl" scrollable>
      <Modal.Header closeButton><Modal.Title>Kiralama Takip Detayı</Modal.Title></Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && detail && (
          <>
            <Row className="g-2 mb-3">
              <Col md={4}><strong>Taşınmaz:</strong> {detail.property?.title}</Col>
              <Col md={4}><strong>Sözleşme:</strong> {detail.leaseContract?.contractNo}</Col>
              <Col md={4}><strong>Durum:</strong> <Badge bg={detail.status === 'ACTIVE' ? 'success' : 'secondary'}>{detail.status}</Badge></Col>
              <Col md={12}><strong>Alarm:</strong> {detail.alerts?.length ? detail.alerts.join(', ') : '—'}</Col>
            </Row>

            <h6 className="text-muted mb-2">Çıkış Checklist</h6>
            <div className="d-flex flex-wrap gap-3 mb-3">
              <Form.Check label="Abonelikler kapatıldı/devredildi" checked={detail.chkSubscriptionsClosed} onChange={(e) => saveChecklist('chkSubscriptionsClosed', e.target.checked)} />
              <Form.Check label="Abonelik borcu yok" checked={detail.chkNoSubscriptionDebt} onChange={(e) => saveChecklist('chkNoSubscriptionDebt', e.target.checked)} />
              <Form.Check label="Site aidat borcu yok" checked={detail.chkNoSiteDebt} onChange={(e) => saveChecklist('chkNoSiteDebt', e.target.checked)} />
              <Form.Check label="Depozito iade edildi" checked={detail.chkDepositReturned} onChange={(e) => saveChecklist('chkDepositReturned', e.target.checked)} />
              <Form.Check label="Son kira tahsil edildi" checked={detail.chkLastRentCollected} onChange={(e) => saveChecklist('chkLastRentCollected', e.target.checked)} />
            </div>

            <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'abonelik')}>
              <Nav variant="tabs" className="mb-3">
                <Nav.Item><Nav.Link eventKey="abonelik">Kiralama Abonelik</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="tahsilat">Kiracı Tahsilat</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="site">Site Takip</Nav.Link></Nav.Item>
              </Nav>
              <Tab.Content>
                <Tab.Pane eventKey="abonelik">
                  <Row className="g-2 mb-2">
                    <Col md={2}><Form.Select value={newSub.subscriptionType} onChange={(e) => setNewSub((s) => ({ ...s, subscriptionType: e.target.value }))}><option value="ELECTRIC">Elektrik</option><option value="WATER">Su</option><option value="GAS">Doğalgaz</option><option value="INTERNET">İnternet</option><option value="PHONE">Telefon</option><option value="SITE_SHARED_METER">Site Ortak Sayaç</option><option value="OTHER">Diğer</option></Form.Select></Col>
                    <Col md={2}><Form.Control placeholder="Sağlayıcı" value={newSub.providerName} onChange={(e) => setNewSub((s) => ({ ...s, providerName: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Abonelik no" value={newSub.subscriptionNo} onChange={(e) => setNewSub((s) => ({ ...s, subscriptionNo: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Tesisat no" value={newSub.installationNo} onChange={(e) => setNewSub((s) => ({ ...s, installationNo: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Sayaç no" value={newSub.meterNo} onChange={(e) => setNewSub((s) => ({ ...s, meterNo: e.target.value }))} /></Col>
                    <Col md={2}><Form.Select value={newSub.transferStatus} onChange={(e) => setNewSub((s) => ({ ...s, transferStatus: e.target.value }))}><option value="NOT_REQUIRED">Not required</option><option value="PENDING_TRANSFER">Pending transfer</option><option value="TRANSFERRED">Transferred</option><option value="CANCELLED">Cancelled</option></Form.Select></Col>
                    <Col md={2}><Form.Control type="date" value={newSub.transferDate} onChange={(e) => setNewSub((s) => ({ ...s, transferDate: e.target.value }))} /></Col>
                    <Col md={3}><Form.Select value={newSub.oldSubscriberCariId} onChange={(e) => setNewSub((s) => ({ ...s, oldSubscriberCariId: e.target.value }))}><option value="">Eski abone (opsiyonel)</option>{caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select></Col>
                    <Col md={3}><Form.Select value={newSub.newSubscriberCariId || detail?.tenantCariId || ''} onChange={(e) => setNewSub((s) => ({ ...s, newSubscriberCariId: e.target.value }))}><option value="">Yeni abone</option>{caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select></Col>
                    <Col md={2}><Form.Select value={newSub.depositStatus} onChange={(e) => setNewSub((s) => ({ ...s, depositStatus: e.target.value }))}><option value="NONE">Depozito yok</option><option value="PAID_BY_TENANT">Kiracı ödedi</option><option value="PAID_BY_LANDLORD">Malik ödedi</option><option value="REFUNDED">İade edildi</option></Form.Select></Col>
                    <Col md={2}><Form.Control placeholder="Depozito tutarı" type="number" step="0.01" value={newSub.depositAmount} onChange={(e) => setNewSub((s) => ({ ...s, depositAmount: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control type="date" value={newSub.lastInvoiceDate} onChange={(e) => setNewSub((s) => ({ ...s, lastInvoiceDate: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Son fatura tutarı" type="number" step="0.01" value={newSub.lastInvoiceAmount} onChange={(e) => setNewSub((s) => ({ ...s, lastInvoiceAmount: e.target.value }))} /></Col>
                    <Col md={2}><Form.Check label="Borç var mı?" checked={newSub.hasDebt} onChange={(e) => setNewSub((s) => ({ ...s, hasDebt: e.target.checked }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Borç tutarı" type="number" step="0.01" value={newSub.debtAmount} onChange={(e) => setNewSub((s) => ({ ...s, debtAmount: e.target.value }))} /></Col>
                    <Col md={4}><Form.Control placeholder="Notlar" value={newSub.notes} onChange={(e) => setNewSub((s) => ({ ...s, notes: e.target.value }))} /></Col>
                    <Col md={2}><Button onClick={addSubscription}>Abonelik Ekle</Button></Col>
                  </Row>
                  <Table size="sm">
                    <thead><tr><th>Tür</th><th>Sağlayıcı</th><th>Abn/Tes/Sayaç</th><th>Devir</th><th>Eski→Yeni Abone</th><th>Depozito</th><th>Son Fatura</th><th>Borç</th><th>Alarm</th><th>PDF</th></tr></thead>
                    <tbody>
                      {(detail.subscriptions || []).map((s: any) => (
                        <tr key={s.id}>
                          <td>{s.subscriptionType}</td>
                          <td>{s.providerName || '—'}</td>
                          <td>{s.subscriptionNo || '-'} / {s.installationNo || '-'} / {s.meterNo || '-'}</td>
                          <td>{s.transferStatus} {s.transferDate ? `(${new Date(s.transferDate).toLocaleDateString('tr-TR')})` : ''}</td>
                          <td>{s.oldSubscriberCari?.name || '—'} → {s.newSubscriberCari?.name || detail?.tenantCari?.name || '—'}</td>
                          <td>{s.depositStatus} {s.depositAmount ? `(${fmt(Number(s.depositAmount || 0))})` : ''}</td>
                          <td>{s.lastInvoiceDate ? `${new Date(s.lastInvoiceDate).toLocaleDateString('tr-TR')} / ${fmt(Number(s.lastInvoiceAmount || 0))}` : '—'}</td>
                          <td>{s.hasDebt ? fmt(Number(s.debtAmount || 0)) : 'Yok'}</td>
                          <td>{(s.transferDate && new Date(s.transferDate) < new Date() && s.transferStatus !== 'TRANSFERRED') ? <span className="text-warning">Devir bekliyor</span> : s.hasDebt ? <span className="text-danger">Borç açık</span> : '—'}</td>
                          <td>
                            <div className="d-flex gap-1 align-items-center">
                              <Form.Select size="sm" style={{ width: 130 }} value={subDocType} onChange={(e) => setSubDocType(e.target.value)}>
                                <option value="TRANSFER_FORM">Devir Formu</option>
                                <option value="LAST_INVOICE">Son Fatura</option>
                                <option value="DEPOSIT_RECEIPT">Depozito Dekontu</option>
                                <option value="OPEN_CLOSE_DOC">Kesme/Açma Belgesi</option>
                                <option value="OTHER">Diğer</option>
                              </Form.Select>
                              <Button size="sm" variant="outline-primary" disabled={uploadingSubId === s.id} onClick={() => { subFileRef.current?.setAttribute('data-sub', s.id); subFileRef.current?.click() }}>{uploadingSubId === s.id ? '...' : 'PDF'}</Button>
                              {s.documents?.length ? <a href={`/api/kira/subscription-documents/${s.documents[0].id}/download`} target="_blank" rel="noopener noreferrer">İndir</a> : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <input
                    ref={subFileRef}
                    type="file"
                    accept="application/pdf"
                    className="d-none"
                    onChange={(e) => {
                      const subId = subFileRef.current?.getAttribute('data-sub')
                      uploadSubscriptionDoc(subId || '', (e.target as HTMLInputElement).files?.[0] || null)
                      e.currentTarget.value = ''
                    }}
                  />
                </Tab.Pane>

                <Tab.Pane eventKey="tahsilat">
                  <Row className="g-2 mb-2">
                    <Col md={3}><Form.Control placeholder="Dönem (YYYY-MM)" value={newCollection.period} onChange={(e) => setNewCollection((s) => ({ ...s, period: e.target.value }))} /></Col>
                    <Col md={3}><Form.Control placeholder="Beklenen tutar" type="number" step="0.01" value={newCollection.expectedAmount} onChange={(e) => setNewCollection((s) => ({ ...s, expectedAmount: e.target.value }))} /></Col>
                    <Col md={2}><Button onClick={addCollection}>Beklenen Tahsilat Ekle</Button></Col>
                  </Row>
                  <Table size="sm">
                    <thead><tr><th>Dönem</th><th>Beklenen</th><th>Ödenen</th><th>Kalan</th><th>Vade</th><th>Durum</th><th>Ceza</th><th>Bağlı Tx</th><th>Tahsilat</th></tr></thead>
                    <tbody>
                      {(detail.rentCollections || []).map((r: any) => (
                        <tr key={r.id}>
                          <td>{r.period}</td>
                          <td>{fmt(r.expectedAmount, r.currency)}</td>
                          <td>{fmt(r.paidAmount, r.currency)}</td>
                          <td>{fmt(r.remainingAmount, r.currency)}</td>
                          <td>{new Date(r.dueDate).toLocaleDateString('tr-TR')}</td>
                          <td>{r.status} {r.delayDays > 0 ? `(${r.delayDays} gün)` : ''}</td>
                          <td>{r.penaltyAmount ? fmt(r.penaltyAmount, r.currency) : '—'}</td>
                          <td>{r.linkedTransactionId ? <a href={`/panel/finans/kasa?tx=${r.linkedTransactionId}`} target="_blank" rel="noopener noreferrer">Fiş</a> : '—'}</td>
                          <td>
                            {r.remainingAmount > 0 ? (
                              <div className="d-flex gap-1">
                                <Form.Control size="sm" style={{ width: 90 }} placeholder="Tutar" value={payments[r.id]?.amount || ''} onChange={(e) => setPayments((p) => ({ ...p, [r.id]: { ...(p[r.id] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), amount: e.target.value } }))} />
                                <Form.Control size="sm" style={{ width: 130 }} type="date" value={payments[r.id]?.paymentDate || ''} onChange={(e) => setPayments((p) => ({ ...p, [r.id]: { ...(p[r.id] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), paymentDate: e.target.value } }))} />
                                <Form.Select size="sm" style={{ width: 130 }} value={payments[r.id]?.accountId || ''} onChange={(e) => setPayments((p) => ({ ...p, [r.id]: { ...(p[r.id] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), accountId: e.target.value } }))}><option value="">Hesap</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select>
                                <Form.Control size="sm" style={{ width: 90 }} placeholder="Ceza %" value={payments[r.id]?.penaltyDailyRate || ''} onChange={(e) => setPayments((p) => ({ ...p, [r.id]: { ...(p[r.id] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), penaltyDailyRate: e.target.value } }))} />
                                <Form.Control size="sm" style={{ width: 120 }} placeholder="Açıklama" value={payments[r.id]?.description || ''} onChange={(e) => setPayments((p) => ({ ...p, [r.id]: { ...(p[r.id] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), description: e.target.value } }))} />
                                <Form.Control size="sm" style={{ width: 110 }} placeholder="Dekont ID" value={payments[r.id]?.receiptId || ''} onChange={(e) => setPayments((p) => ({ ...p, [r.id]: { ...(p[r.id] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), receiptId: e.target.value } }))} />
                                <Button size="sm" onClick={() => payCollection(r.id)}>Tahsil</Button>
                              </div>
                            ) : 'Tamam'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Tab.Pane>

                <Tab.Pane eventKey="site">
                  <Row className="g-2 mb-2">
                    <Col md={2}><Form.Check label="Site var mı?" checked={siteForm.siteVarMi} onChange={(e) => setSiteForm((s) => ({ ...s, siteVarMi: e.target.checked }))} /></Col>
                    <Col md={3}><Form.Control placeholder="Site adı" value={siteForm.siteAdi} onChange={(e) => setSiteForm((s) => ({ ...s, siteAdi: e.target.value }))} /></Col>
                    <Col md={3}><Form.Control placeholder="Yönetici adı" value={siteForm.yoneticiAdi} onChange={(e) => setSiteForm((s) => ({ ...s, yoneticiAdi: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Telefon" value={siteForm.yoneticiTelefon} onChange={(e) => setSiteForm((s) => ({ ...s, yoneticiTelefon: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Email" value={siteForm.yonetimEmail} onChange={(e) => setSiteForm((s) => ({ ...s, yonetimEmail: e.target.value }))} /></Col>
                    <Col md={3}><Form.Select value={siteForm.aidatSorumlusu} onChange={(e) => setSiteForm((s) => ({ ...s, aidatSorumlusu: e.target.value }))}><option value="TENANT">TENANT</option><option value="LANDLORD">LANDLORD</option><option value="SHARED">SHARED</option></Form.Select></Col>
                    <Col md={2}><Form.Control placeholder="Aylık aidat" value={siteForm.aylikAidatTutari} onChange={(e) => setSiteForm((s) => ({ ...s, aylikAidatTutari: e.target.value }))} /></Col>
                    <Col md={2}><Form.Control placeholder="Ödeme günü" value={siteForm.odemeGunu} onChange={(e) => setSiteForm((s) => ({ ...s, odemeGunu: e.target.value }))} /></Col>
                    <Col md={2}><Form.Check label="Gecikme uyarısı" checked={siteForm.gecikmeUyarisi} onChange={(e) => setSiteForm((s) => ({ ...s, gecikmeUyarisi: e.target.checked }))} /></Col>
                    <Col md={2}><Button onClick={saveSiteCard}>Site Kartını Kaydet</Button></Col>
                  </Row>

                  <Row className="g-2 mb-2">
                    <Col md={3}><Form.Control placeholder="Dönem (YYYY-MM)" value={newDue.period} onChange={(e) => setNewDue((s) => ({ ...s, period: e.target.value }))} /></Col>
                    <Col md={3}><Form.Control placeholder="Beklenen aidat" value={newDue.expectedDue} onChange={(e) => setNewDue((s) => ({ ...s, expectedDue: e.target.value }))} /></Col>
                    <Col md={2}><Button onClick={addDue}>Aidat Satırı Ekle</Button></Col>
                  </Row>
                  <Table size="sm">
                    <thead><tr><th>Dönem</th><th>Beklenen</th><th>Ödenen</th><th>Durum</th><th>Ödeme</th></tr></thead>
                    <tbody>
                      {(detail.siteTrackings?.[0]?.dues || []).map((d: any) => {
                        const key = `due_${d.id}`
                        return (
                          <tr key={d.id}>
                            <td>{d.period}</td>
                            <td>{fmt(d.expectedDue)}</td>
                            <td>{fmt(d.paidAmount)}</td>
                            <td>{d.status}</td>
                            <td>
                              <div className="d-flex gap-1">
                                <Form.Control size="sm" style={{ width: 110 }} placeholder="Tutar" value={payments[key]?.amount || ''} onChange={(e) => setPayments((p) => ({ ...p, [key]: { ...(p[key] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), amount: e.target.value } }))} />
                                <Form.Select size="sm" style={{ width: 140 }} value={payments[key]?.accountId || ''} onChange={(e) => setPayments((p) => ({ ...p, [key]: { ...(p[key] || { amount: '', accountId: '', penaltyDailyRate: '', paymentDate: '', description: '', receiptId: '' }), accountId: e.target.value } }))}><option value="">Hesap</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select>
                                <Button size="sm" onClick={() => payDue(d.id)}>Öde</Button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </Table>
                  <div className="d-flex gap-2 align-items-center mb-2">
                    <Form.Select size="sm" style={{ width: 220 }} value={siteDocType} onChange={(e) => setSiteDocType(e.target.value)}>
                      <option value="MANAGEMENT_DECISION">Yönetim kararı</option>
                      <option value="DUE_NOTICE">Aidat bildirimi</option>
                      <option value="PAYMENT_RECEIPT">Ödeme dekontu</option>
                      <option value="WARNING_LETTER">İhtarname</option>
                      <option value="OTHER">Diğer</option>
                    </Form.Select>
                    <Button size="sm" variant="outline-primary" onClick={() => siteFileRef.current?.click()}>Site PDF Yükle</Button>
                    <input
                      ref={siteFileRef}
                      type="file"
                      accept="application/pdf"
                      className="d-none"
                      onChange={(e) => {
                        uploadSiteDoc((e.target as HTMLInputElement).files?.[0] || null)
                        e.currentTarget.value = ''
                      }}
                    />
                  </div>
                  {(detail.siteTrackings?.[0]?.documents || []).length > 0 ? (
                    <Table size="sm">
                      <thead><tr><th>Tür</th><th>Dosya</th><th>Versiyon</th><th></th></tr></thead>
                      <tbody>
                        {detail.siteTrackings[0].documents.map((d: any) => (
                          <tr key={d.id}>
                            <td>{d.docType}</td>
                            <td>{d.originalFileName}</td>
                            <td>v{d.versionNumber}</td>
                            <td><a href={`/api/kira/site-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a></td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  ) : <p className="small text-muted">Site belgesi yok.</p>}
                </Tab.Pane>
              </Tab.Content>
            </Tab.Container>
          </>
        )}
      </Modal.Body>
      <Modal.Footer><Button variant="secondary" onClick={onClose}>Kapat</Button></Modal.Footer>
    </Modal>
  )
}
