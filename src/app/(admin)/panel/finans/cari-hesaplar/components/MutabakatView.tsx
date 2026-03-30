'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Button, Table, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

export default function MutabakatView() {
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [cashCariId, setCashCariId] = useState('')
  const [from, setFrom] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10))
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10))
  const [ledgerRows, setLedgerRows] = useState<{ date: string; docType: string; docNo: string; debit: number; credit: number; balance: number }[]>([])
  const [lastPaymentDate, setLastPaymentDate] = useState<string | null>(null)
  const [mutabakatStatus, setMutabakatStatus] = useState('')
  const [logStatus, setLogStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showAddCari, setShowAddCari] = useState(false)
  const [savingLog, setSavingLog] = useState(false)

  const STATUS_LABEL: Record<string, string> = { SENT: 'Gönderildi', READ: 'Okundu', APPROVED: 'Onaylandı', REJECTED: 'Red edildi' }

  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => {
    if (!cashCariId) { setLedgerRows([]); setLastPaymentDate(null); return }
    setLoading(true)
    fetch(`/api/finans/cari-hesaplar/ledger?cashCariId=${encodeURIComponent(cashCariId)}&from=${from}&to=${to}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.rows) setLedgerRows(data.rows)
        else setLedgerRows([])
        setLastPaymentDate(data.lastPaymentDate || null)
      })
      .finally(() => setLoading(false))
  }, [cashCariId, from, to])

  useEffect(() => {
    if (!cashCariId || !from || !to) { setLogStatus(null); return }
    fetch(`/api/finans/cari-hesaplar/mutabakat-log?cashCariId=${encodeURIComponent(cashCariId)}&from=${from}&to=${to}`)
      .then((r) => r.json())
      .then((data) => setLogStatus(data?.status ?? null))
  }, [cashCariId, from, to])

  const saveMutabakatStatus = () => {
    if (!cashCariId || !mutabakatStatus) return
    setSavingLog(true)
    fetch('/api/finans/cari-hesaplar/mutabakat-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cashCariId, periodFrom: from, periodTo: to, status: mutabakatStatus }),
    })
      .then((r) => r.json())
      .then((data) => { if (!data.error) { setLogStatus(mutabakatStatus); toast.success('Mutabakat durumu kaydedildi.') } })
      .catch(() => toast.error('Kaydedilemedi'))
      .finally(() => setSavingLog(false))
  }

  const openBalance = ledgerRows.length > 0 ? ledgerRows[ledgerRows.length - 1].balance : 0

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">Seçili tarih aralığında cari ekstre (mutabakat dökümü). PDF çıktı tarayıcı yazdır ile alınabilir.</p>
          <Row className="g-2 align-items-end">
            <Col md={4}>
              <Form.Group>
                <Form.Label className="small">Cari</Form.Label>
                <InputGroup>
                  <Form.Select value={cashCariId} onChange={(e) => setCashCariId(e.target.value)}>
                    <option value="">Seçin</option>
                    {caris.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                  <Button variant="outline-secondary" size="sm" onClick={() => setShowAddCari(true)} title="Yeni cari ekle">+ Cari</Button>
                </InputGroup>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Başlangıç</Form.Label>
                <Form.Control type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Bitiş</Form.Label>
                <Form.Control type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Button variant="outline-secondary" onClick={() => window.print()}>Yazdır / PDF</Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header><strong>Mutabakat dökümü</strong></Card.Header>
        <Card.Body className="p-0">
          {!cashCariId ? (
            <p className="text-muted p-3 mb-0">Cari seçin.</p>
          ) : loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <>
              <div className="p-3 border-bottom bg-light">
                <div className="mb-1"><strong>Açık bakiye (dönem sonu):</strong> {formatMoney(openBalance)}</div>
                {lastPaymentDate && <div className="small text-muted"><strong>Son ödeme tarihi:</strong> {lastPaymentDate}</div>}
                {logStatus && <div className="small mt-1"><strong>Mutabakat durumu:</strong> <span className="badge bg-secondary">{STATUS_LABEL[logStatus] || logStatus}</span></div>}
              </div>
              <div className="p-2 border-bottom d-flex align-items-center gap-2 flex-wrap">
                <span className="small">Mutabakat durumu güncelle:</span>
                <Form.Select size="sm" style={{ width: 140 }} value={mutabakatStatus} onChange={(e) => setMutabakatStatus(e.target.value)}>
                  <option value="">Seçin</option>
                  <option value="SENT">Gönderildi</option>
                  <option value="READ">Okundu</option>
                  <option value="APPROVED">Onaylandı</option>
                  <option value="REJECTED">Red edildi</option>
                </Form.Select>
                <Button size="sm" variant="outline-primary" onClick={saveMutabakatStatus} disabled={!mutabakatStatus || savingLog}>{savingLog ? 'Kaydediliyor...' : 'Kaydet'}</Button>
              </div>
              <Table responsive size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Belge Türü</th>
                    <th>Belge No</th>
                    <th className="text-end">Borç</th>
                    <th className="text-end">Alacak</th>
                    <th className="text-end">Bakiye</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerRows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.date}</td>
                      <td>{r.docType}</td>
                      <td>{r.docNo}</td>
                      <td className="text-end">{r.debit > 0 ? formatMoney(r.debit) : ''}</td>
                      <td className="text-end">{r.credit > 0 ? formatMoney(r.credit) : ''}</td>
                      <td className="text-end fw-bold">{formatMoney(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
        </Card.Body>
      </Card>

      <AddCariModal
        show={showAddCari}
        onHide={() => setShowAddCari(false)}
        onSuccess={() => {
          fetch('/api/finans/caris').then((r) => r.json()).then((d) => Array.isArray(d) && setCaris(d))
          setShowAddCari(false)
          toast.success('Cari eklendi.')
        }}
      />
    </>
  )
}
