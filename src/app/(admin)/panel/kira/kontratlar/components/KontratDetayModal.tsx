'use client'

import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Col, Form, Modal, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

const DOC_TYPES: Record<string, string> = {
  ANA_SOZLESME: 'Ana Sözleşme',
  EK_PROTOKOL: 'Ek Protokol',
  TAHLIYE_TUTANAGI: 'Tahliye Tutanağı',
  DEPOZITO_IADE: 'Depozito İade Belgesi',
  DIGER: 'Diğer',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Props = { contractId: string; onClose: () => void; onRefresh: () => void }

export default function KontratDetayModal({ contractId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [docType, setDocType] = useState('ANA_SOZLESME')
  const fileRef = useRef<HTMLInputElement>(null)
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([])
  const [tahsilat, setTahsilat] = useState<{ [k: string]: string }>({})
  const [renewalRate, setRenewalRate] = useState('')
  const [renewalMonths, setRenewalMonths] = useState('12')

  const load = () => {
    setLoading(true)
    fetch(`/api/kira/kontratlar/${contractId}`)
      .then((r) => r.json())
      .then((d) => !d.error && setDetail(d))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [contractId])
  useEffect(() => { fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : [])) }, [])

  const uploadDoc = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') return toast.error('Sadece PDF')
    const fd = new FormData()
    fd.append('file', file)
    fd.append('docType', docType)
    setUploading(true)
    fetch(`/api/kira/kontratlar/${contractId}/documents`, { method: 'POST', body: fd })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Belge yüklendi')
        load()
      })
      .catch((err) => toast.error(err?.message || 'Yüklenemedi'))
      .finally(() => { setUploading(false); e.target.value = '' })
  }

  const generateAccrual = () => {
    fetch(`/api/kira/kontratlar/${contractId}/accruals`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Aylık tahakkuk oluşturuldu')
        load()
        onRefresh()
      })
      .catch((err) => toast.error(err?.message || 'Oluşturulamadı'))
  }

  const payAccrual = (accrualId: string) => {
    const paidAmount = Number(tahsilat[`amt_${accrualId}`] || 0)
    const accountId = tahsilat[`acc_${accrualId}`] || detail?.accountId || ''
    if (!paidAmount || paidAmount <= 0) return toast.error('Tahsilat tutarı girin')
    if (!accountId) return toast.error('Hesap seçin')
    fetch(`/api/kira/kontratlar/${contractId}/accruals/${accrualId}/tahsilat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paidAmount, accountId }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Tahsilat işlendi')
        load()
        onRefresh()
      })
      .catch((err) => toast.error(err?.message || 'Tahsilat başarısız'))
  }

  const renewContract = () => {
    fetch(`/api/kira/kontratlar/${contractId}/yenile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ renewalRate: renewalRate ? Number(renewalRate) : undefined, renewalMonths: renewalMonths ? Number(renewalMonths) : undefined }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Sözleşme yenilendi ve yeni versiyon oluşturuldu')
        load()
        onRefresh()
      })
      .catch((err) => toast.error(err?.message || 'Yenileme başarısız'))
  }

  const runTerminationFinance = () => {
    fetch(`/api/kira/kontratlar/${contractId}/fesih-finans`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Fesih finans işlemi işlendi')
        load()
        onRefresh()
      })
      .catch((err) => toast.error(err?.message || 'Fesih finansı başarısız'))
  }

  return (
    <Modal show onHide={onClose} size="xl" scrollable>
      <Modal.Header closeButton><Modal.Title>Kira sözleşme detayı</Modal.Title></Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && detail && (
          <>
            <Row className="g-2 mb-3">
              <Col md={6}><strong>Sözleşme No:</strong> {detail.contractNo}</Col>
              <Col md={6}><strong>Taşınmaz:</strong> {detail.property?.title ?? '—'}</Col>
              <Col md={3}><strong>Kiralayan:</strong> {detail.landlordCari?.name ?? '—'}</Col>
              <Col md={3}><strong>Kiracı:</strong> {detail.tenantCari?.name ?? '—'}</Col>
              <Col md={3}><strong>Durum:</strong> <Badge bg={detail.status === 'ACTIVE' ? 'success' : detail.status === 'EXPIRING_SOON' || detail.status === 'RENEWAL_PENDING' ? 'warning' : 'secondary'}>{detail.status}</Badge></Col>
              <Col md={3}><strong>Aylık Kira:</strong> {formatMoney(detail.monthlyRent, detail.currency)}</Col>
            </Row>
            <div className="d-flex flex-wrap gap-2 mb-3">
              <Form.Control style={{ width: 120 }} size="sm" type="number" placeholder="Artış %" value={renewalRate} onChange={(e) => setRenewalRate(e.target.value)} />
              <Form.Control style={{ width: 120 }} size="sm" type="number" placeholder="Ay" value={renewalMonths} onChange={(e) => setRenewalMonths(e.target.value)} />
              <Button size="sm" variant="outline-primary" onClick={renewContract}>Sözleşmeyi Yenile</Button>
              <Button size="sm" variant="outline-danger" onClick={runTerminationFinance}>Fesih Finansını İşle</Button>
            </div>

            <h6 className="text-muted mb-2">PDF Belgeler</h6>
            <div className="d-flex gap-2 align-items-center mb-2">
              <Form.Select size="sm" style={{ width: 'auto' }} value={docType} onChange={(e) => setDocType(e.target.value)}>
                {Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
              <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? 'Yükleniyor...' : 'PDF Yükle'}</Button>
              <input ref={fileRef} type="file" accept="application/pdf" className="d-none" onChange={uploadDoc} />
            </div>
            {detail.documents?.length > 0 ? (
              <Table size="sm"><thead><tr><th>Tür</th><th>Dosya</th><th>v</th><th></th></tr></thead><tbody>{detail.documents.filter((d: any) => d.isActiveVersion).map((d: any) => <tr key={d.id}><td>{DOC_TYPES[d.docType] ?? d.docType}</td><td>{d.originalFileName}</td><td>{d.versionNumber}</td><td><a href={`/api/kira/kontrat-documents/${d.id}/download`} target="_blank" rel="noopener noreferrer">İndir</a></td></tr>)}</tbody></Table>
            ) : <p className="text-muted small">Belge yok.</p>}

            <h6 className="text-muted mb-2">Aylık Tahakkuklar</h6>
            <div className="mb-2"><Button size="sm" variant="outline-success" onClick={generateAccrual}>Bu Ay Tahakkuk Üret</Button></div>
            {detail.accruals?.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Dönem</th><th>Vade</th><th>Beklenen</th><th>Ödenen</th><th>Kalan</th><th>Gecikme</th><th>Durum</th><th>Tahsilat</th></tr></thead>
                <tbody>
                  {detail.accruals.map((a: any) => (
                    <tr key={a.id}>
                      <td>{new Date(a.accrualMonth).toLocaleDateString('tr-TR', { year: 'numeric', month: '2-digit' })}</td>
                      <td>{new Date(a.dueDate).toLocaleDateString('tr-TR')}</td>
                      <td>{formatMoney(a.expectedRent, detail.currency)}</td>
                      <td>{formatMoney(a.paidRent, detail.currency)}</td>
                      <td>{formatMoney(a.remainingBalance, detail.currency)}</td>
                      <td>{a.delayDays || 0} gün</td>
                      <td>{a.status}</td>
                      <td>
                        {a.remainingBalance > 0 ? (
                          <div className="d-flex gap-1">
                            <Form.Control size="sm" style={{ width: 110 }} placeholder="Tutar" type="number" step="0.01" value={tahsilat[`amt_${a.id}`] || ''} onChange={(e) => setTahsilat((s) => ({ ...s, [`amt_${a.id}`]: e.target.value }))} />
                            <Form.Select size="sm" style={{ width: 140 }} value={tahsilat[`acc_${a.id}`] || detail.accountId || ''} onChange={(e) => setTahsilat((s) => ({ ...s, [`acc_${a.id}`]: e.target.value }))}><option value="">Hesap</option>{accounts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Form.Select>
                            <Button size="sm" variant="primary" onClick={() => payAccrual(a.id)}>Tahsilat</Button>
                          </div>
                        ) : 'Tamam'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : <p className="text-muted small">Tahakkuk kaydı yok.</p>}
          </>
        )}
      </Modal.Body>
      <Modal.Footer><Button variant="secondary" onClick={onClose}>Kapat</Button></Modal.Footer>
    </Modal>
  )
}
