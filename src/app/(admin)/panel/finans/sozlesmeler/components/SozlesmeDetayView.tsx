'use client'

import { useEffect, useState } from 'react'
import { Row, Col, Card, Table, Nav, Tab, Button, Form } from 'react-bootstrap'
import { toast } from 'react-toastify'

function formatMoney(n: number, cur = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: cur }).format(n)
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  SENT_FOR_SIGNATURE: 'İmza Bekliyor',
  SIGNED: 'İmzalı',
  ACTIVE: 'Aktif',
  SUSPENDED: 'Askıda',
  TERMINATED: 'Feshedildi',
  EXPIRED: 'Süresi Doldu',
}

const REMINDER_TYPE_LABELS: Record<string, string> = {
  EXPIRY_30: 'Bitiş (30 gün)',
  EXPIRED: 'Süresi doldu',
  VADE: 'Vade',
  FATURA_GECIKME: 'Fatura gecikmesi',
  TAHSILAT_GECIKME: 'Tahsilat gecikmesi',
}

type ContractDetail = {
  id: string
  contractNo: string
  name: string
  contractType: string
  cashCari: { id: string; name: string }
  startDate: string
  endDate: string | null
  status: string
  currency: string
  totalAmount: number | null
  vatIncluded: boolean
  vatRate: number | null
  invoiceWillBeIssued: boolean
  billingPeriod: string | null
  dueDays: number | null
  paymentMethod: string | null
  lateFeeNote: string | null
  depositAmount: number | null
  depositReturnNote: string | null
  notes: string | null
  summary: { totalPlanned: number; totalInvoiced: number; totalPaid: number; openBalance: number; lastInvoiceDueDate: string | null }
  schedules: { id: string; periodDate: string; plannedIssueDate: string; plannedDueDate: string; plannedAmount: number; currency: string; status: string; linkedInvoice: { id: string; number: string; totalAmount: number; paidAmount: number; status: string } | null }[]
  invoices: { id: string; number: string; invoiceDate: string; dueDate: string; totalAmount: number; paidAmount: number; status: string }[]
  documents: { id: string; path: string; originalName: string | null; version: number | null }[]
  reminders: { id: string; reminderType: string; dueDate: string | null; message: string | null }[]
}

type Props = { contractId: string; onClose: () => void; onRefresh: () => void }

export default function SozlesmeDetayView({ contractId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<ContractDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [payingScheduleId, setPayingScheduleId] = useState<string | null>(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  const load = () => {
    setLoading(true)
    fetch(`/api/finans/contracts/${contractId}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setDetail(d) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [contractId])

  const generateSchedules = () => {
    setGenerating(true)
    fetch(`/api/finans/contracts/${contractId}/schedules`, { method: 'POST' })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success(d.created > 0 ? `${d.created} plan satırı eklendi.` : 'Plan zaten dolu.')
        load()
        onRefresh()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setGenerating(false))
  }

  const uploadDocument = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    setUploadingDoc(true)
    const fd = new FormData()
    fd.append('file', file)
    fetch('/api/upload', { method: 'POST', body: fd })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        const f = data.files?.[0]
        if (!f?.url) throw new Error('Yanıt geçersiz')
        return fetch(`/api/finans/contracts/${contractId}/documents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: f.url, originalName: f.originalName || file.name }),
        })
      })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Belge eklendi.')
        load()
      })
      .catch((err) => toast.error(err.message))
      .finally(() => { setUploadingDoc(false); e.target.value = '' })
  }

  const handlePrint = () => {
    if (!detail) return
    const win = window.open('', '_blank')
    if (!win) return
    const html = `
<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sözleşme ${detail.contractNo}</title>
<style>body{font-family:system-ui;padding:24px;max-width:800px;margin:0 auto} table{border-collapse:collapse;width:100%} th,td{border:1px solid #ddd;padding:8px} th{text-align:left}</style></head><body>
<h1>Sözleşme: ${detail.contractNo}</h1>
<p><strong>Ad:</strong> ${detail.name}</p>
<p><strong>Cari:</strong> ${detail.cashCari?.name ?? ''}</p>
<p><strong>Başlangıç:</strong> ${new Date(detail.startDate).toLocaleDateString('tr-TR')} &middot; <strong>Bitiş:</strong> ${detail.endDate ? new Date(detail.endDate).toLocaleDateString('tr-TR') : 'Belirsiz'}</p>
<p><strong>Durum:</strong> ${detail.status} &middot; <strong>Toplam:</strong> ${detail.totalAmount != null ? formatMoney(detail.totalAmount, detail.currency) : '—'}</p>
<p><strong>Kesilen:</strong> ${formatMoney(detail.summary.totalInvoiced)} &middot; <strong>Tahsil edilen:</strong> ${formatMoney(detail.summary.totalPaid)} &middot; <strong>Açık bakiye:</strong> ${formatMoney(detail.summary.openBalance)}</p>
${detail.notes ? `<p><strong>Not:</strong> ${detail.notes}</p>` : ''}
</body></html>`
    win.document.write(html)
    win.document.close()
    win.focus()
    setTimeout(() => { win.print(); win.close() }, 300)
  }

  const createInvoiceFromSchedule = (scheduleId: string) => {
    setPayingScheduleId(scheduleId)
    fetch(`/api/finans/contracts/${contractId}/schedules/${scheduleId}/invoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Fatura oluşturuldu.')
        load()
        onRefresh()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setPayingScheduleId(null))
  }

  if (loading && !detail) return <p className="text-muted">Yükleniyor...</p>
  if (!detail) return <p className="text-muted">Sözleşme bulunamadı.</p>

  const daysLeft = detail.endDate ? Math.ceil((new Date(detail.endDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000)) : null

  return (
    <>
      <Row className="g-2 mb-3">
        <Col>
          <strong>{detail.contractNo}</strong> — {detail.name}
        </Col>
        <Col xs="auto" className="d-flex gap-1">
          <Button size="sm" variant="outline-primary" onClick={handlePrint}>Yazdır</Button>
          <Button size="sm" variant="outline-secondary" onClick={onClose}>Kapat</Button>
        </Col>
      </Row>
      <Row className="g-2 mb-3">
        <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small">Durum: {STATUS_LABELS[detail.status] ?? detail.status}</Card.Body></Card></Col>
        <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small">Toplam bedel: {detail.totalAmount != null ? formatMoney(detail.totalAmount, detail.currency) : '—'}</Card.Body></Card></Col>
        <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small">Kesilen fatura: {formatMoney(detail.summary.totalInvoiced)}</Card.Body></Card></Col>
        <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small">Tahsil edilen: {formatMoney(detail.summary.totalPaid)}</Card.Body></Card></Col>
        <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small">Açık bakiye: {formatMoney(detail.summary.openBalance)}</Card.Body></Card></Col>
        <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small">Kalan gün: {daysLeft != null ? (daysLeft > 0 ? daysLeft : 'Süresi doldu') : '—'}</Card.Body></Card></Col>
      </Row>
      <Row className="g-2 mb-3">
        <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small">Son fatura vadesi: {detail.summary.lastInvoiceDueDate ? new Date(detail.summary.lastInvoiceDueDate).toLocaleDateString('tr-TR') : '—'}</Card.Body></Card></Col>
      </Row>

      <Tab.Container defaultActiveKey="genel">
        <Nav variant="tabs">
          <Nav.Item><Nav.Link eventKey="genel">Genel bilgiler</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="plan">Faturalama planı</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="belgeler">Belgeler</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="degisiklikler">Değişiklikler / Ek protokoller</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="finans">Finans</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="hatirlatmalar">Hatırlatmalar</Nav.Link></Nav.Item>
        </Nav>
        <Tab.Content className="border p-2 mt-2">
          <Tab.Pane eventKey="genel">
            <p><strong>Cari (taraf):</strong> {detail.cashCari?.name}</p>
            <p><strong>Başlangıç:</strong> {new Date(detail.startDate).toLocaleDateString('tr-TR')} · <strong>Bitiş:</strong> {detail.endDate ? new Date(detail.endDate).toLocaleDateString('tr-TR') : 'Belirsiz süreli'}</p>
            <p><strong>Faturalama:</strong> {detail.invoiceWillBeIssued ? 'Evet' : 'Hayır'} · Periyot: {detail.billingPeriod || '—'} · Vade günü: {detail.dueDays ?? '—'}</p>
            {detail.paymentMethod && <p><strong>Tahsilat yöntemi:</strong> {detail.paymentMethod}</p>}
            {detail.lateFeeNote && <p><strong>Gecikme faizi / ceza:</strong> {detail.lateFeeNote}</p>}
            {detail.depositAmount != null && detail.depositAmount > 0 && (
              <p><strong>Depozito / teminat:</strong> {formatMoney(detail.depositAmount)}{detail.depositReturnNote ? ` · İade: ${detail.depositReturnNote}` : ''}</p>
            )}
            {detail.notes && <p className="text-muted"><strong>Not:</strong> {detail.notes}</p>}
          </Tab.Pane>
          <Tab.Pane eventKey="plan">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span>Plan satırları (Fatura Kes ile fatura oluşturulur)</span>
              {detail.invoiceWillBeIssued && (
                <Button size="sm" variant="outline-primary" onClick={generateSchedules} disabled={generating}>
                  {generating ? 'Üretiliyor...' : 'Plan üret'}
                </Button>
              )}
            </div>
            {detail.schedules.length === 0 ? (
              <p className="text-muted">Plan satırı yok. &quot;Plan üret&quot; ile sözleşme periyoduna göre satırlar oluşturulur.</p>
            ) : (
              <Table size="sm">
                <thead><tr><th>Dönem</th><th>Planlanan kesim</th><th>Vade</th><th>Tutar</th><th>Durum</th><th></th></tr></thead>
                <tbody>
                  {detail.schedules.map((s) => (
                    <tr key={s.id}>
                      <td>{s.periodDate}</td>
                      <td>{new Date(s.plannedIssueDate).toLocaleDateString('tr-TR')}</td>
                      <td>{new Date(s.plannedDueDate).toLocaleDateString('tr-TR')}</td>
                      <td>{formatMoney(s.plannedAmount, s.currency)}</td>
                      <td>{s.status === 'INVOICED' ? 'Fatura kesildi' : s.status === 'OVERDUE' ? 'Vadesi geçti' : 'Planlandı'}</td>
                      <td>
                        {s.status === 'PLANNED' || s.status === 'OVERDUE' ? (
                          <Button size="sm" variant="success" onClick={() => createInvoiceFromSchedule(s.id)} disabled={!!payingScheduleId}>
                            {payingScheduleId === s.id ? '...' : 'Fatura Kes'}
                          </Button>
                        ) : s.linkedInvoice ? (
                          <Button size="sm" variant="outline-secondary" as="a" href={`/panel/finans/faturalar?invoiceId=${s.linkedInvoice.id}`} target="_blank">Faturaya git</Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Tab.Pane>
          <Tab.Pane eventKey="belgeler">
            <p className="fw-semibold small text-muted mb-2">Belge koyma yeri — Sözleşme PDF veya belge ekleyin</p>
            <div className="mb-3">
              <Form.Control
                type="file"
                accept=".pdf,application/pdf,image/*,.doc,.docx,.xls,.xlsx,.txt"
                onChange={uploadDocument}
                disabled={uploadingDoc}
                className="form-control-sm"
              />
              {uploadingDoc && <span className="small text-muted ms-2">Yükleniyor...</span>}
            </div>
            {detail.documents.length === 0 ? (
              <p className="text-muted">Henüz belge eklenmemiş. Yukarıdan dosya seçip yükleyin.</p>
            ) : (
              <ul className="list-unstyled mb-0">
                {detail.documents.map((d) => (
                  <li key={d.id} className="mb-1">
                    <a href={d.path} target="_blank" rel="noopener noreferrer">{d.originalName || d.path || d.id}</a>
                    {d.version != null && <span className="text-muted small ms-1">(v{d.version})</span>}
                  </li>
                ))}
              </ul>
            )}
          </Tab.Pane>
          <Tab.Pane eventKey="degisiklikler">
            <p className="text-muted">Ek protokol ve revizyon geçmişi ileride eklenecektir.</p>
          </Tab.Pane>
          <Tab.Pane eventKey="finans">
            <p className="small text-muted">Bu sözleşmeden kesilen faturalar ve tahsilatlar.</p>
            {detail.invoices.length === 0 ? <p className="text-muted">Henüz fatura kesilmedi.</p> : (
              <Table size="sm">
                <thead><tr><th>Fatura no</th><th>Tarih</th><th>Vade</th><th className="text-end">Tutar</th><th className="text-end">Ödenen</th><th>Durum</th><th></th></tr></thead>
                <tbody>
                  {detail.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>{inv.number || inv.id.slice(0, 8)}</td>
                      <td>{new Date(inv.invoiceDate).toLocaleDateString('tr-TR')}</td>
                      <td>{new Date(inv.dueDate).toLocaleDateString('tr-TR')}</td>
                      <td className="text-end">{formatMoney(inv.totalAmount)}</td>
                      <td className="text-end">{formatMoney(inv.paidAmount)}</td>
                      <td>{inv.status}</td>
                      <td><Button size="sm" variant="outline-secondary" as="a" href={`/panel/finans/faturalar?invoiceId=${inv.id}`} target="_blank">Görüntüle</Button></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Tab.Pane>
          <Tab.Pane eventKey="hatirlatmalar">
            <p className="small text-muted mb-2">Yenileme, vade ve bildirim hatırlatmaları.</p>
            {(detail.reminders?.length ?? 0) === 0 ? (
              <p className="text-muted">Bu sözleşme için kayıtlı hatırlatma yok.</p>
            ) : (
              <Table size="sm">
                <thead><tr><th>Tür</th><th>Tarih</th><th>Mesaj</th></tr></thead>
                <tbody>
                  {detail.reminders.map((r) => (
                    <tr key={r.id}>
                      <td>{REMINDER_TYPE_LABELS[r.reminderType] ?? r.reminderType}</td>
                      <td>{r.dueDate ? new Date(r.dueDate).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>{r.message ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Tab.Pane>
        </Tab.Content>
      </Tab.Container>
    </>
  )
}
