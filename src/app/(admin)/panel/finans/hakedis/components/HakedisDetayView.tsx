'use client'

import { useEffect, useState } from 'react'
import { Row, Col, Card, Table, Nav, Tab, Button, Form, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Detail = {
  user: { id: string; name: string; email: string; iban: string | null; isActive: boolean }
  period: { id: string; label: string }
  summary: { toplamHakedis: number; toplamKesinti: number; net: number; odenen: number; kalan: number }
  approval: { status: string; approvedAt: string | null; approvedBy: string | null } | null
  maas: { totalBrut: number; totalDeductions: number; payableNet: number; deductions: { type: string; amount: number; description: string | null }[] } | null
  prim: { id: string; ruleName: string; matrahAmount: number; amount: number }[]
  masraf: { id: string; expenseDate: string; category: string; amount: number; status: string }[]
  odemeGecmisi: { id: string; transactionDate: string; accountName: string; netAmount: number; paymentMethod: string; description: string | null }[]
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

type Props = { canManage?: boolean; userId: string; periodId: string; onClose: () => void; onRefresh: () => void }

export default function HakedisDetayView({ canManage = false, userId, periodId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [showPay, setShowPay] = useState(false)
  const [accounts, setAccounts] = useState<{ id: string; name: string; type?: string }[]>([])
  const [payAmount, setPayAmount] = useState('')
  const [payAccountId, setPayAccountId] = useState('')
  const [payMethod, setPayMethod] = useState('HAVALE_EFT')
  const [payDesc, setPayDesc] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/finans/hakedis/detail?userId=${encodeURIComponent(userId)}&periodId=${encodeURIComponent(periodId)}`)
      .then((r) => r.json())
      .then((data) => { if (!data.error) setDetail(data) })
      .finally(() => setLoading(false))
  }, [userId, periodId])

  useEffect(() => {
    if (!canManage) return
    fetch('/api/finans/accounts?activeOnly=true').then((r) => r.json()).then((d) => Array.isArray(d) && setAccounts(d.map((a: { id: string; name: string; type?: string }) => ({ id: a.id, name: a.name, type: a.type || 'KASA' }))))
  }, [canManage])

  const handleApprove = (action: 'submit' | 'approve' | 'reject') => {
    fetch('/api/finans/hakedis/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, periodId, action }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success(action === 'approve' ? 'Onaylandı.' : action === 'submit' ? 'Onaya gönderildi.' : 'Geri alındı.')
        onRefresh()
        setLoading(true)
        fetch(`/api/finans/hakedis/detail?userId=${encodeURIComponent(userId)}&periodId=${encodeURIComponent(periodId)}`)
          .then((r) => r.json())
          .then((d) => { if (!d.error) setDetail(d) })
          .finally(() => setLoading(false))
      })
      .catch((e) => toast.error(e.message))
  }

  const handlePay = () => {
    const amt = Number(payAmount)
    if (!payAccountId || amt <= 0) { toast.warning('Hesap ve tutar girin'); return }
    setSaving(true)
    fetch('/api/finans/hakedis/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, periodId, accountId: payAccountId, paymentMethod: payMethod, amount: amt, description: payDesc || undefined }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Ödeme kaydedildi.')
        setShowPay(false)
        setPayAmount('')
        onRefresh()
        setLoading(true)
        fetch(`/api/finans/hakedis/detail?userId=${encodeURIComponent(userId)}&periodId=${encodeURIComponent(periodId)}`)
          .then((r) => r.json())
          .then((d) => { if (!d.error) setDetail(d) })
          .finally(() => setLoading(false))
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  if (loading && !detail) return <p className="text-muted">Yükleniyor...</p>
  if (!detail) return <p className="text-muted">Detay alınamadı.</p>

  const { summary, approval } = detail
  const selectedAccount = accounts.find((a) => a.id === payAccountId)
  const isBankPay = selectedAccount?.type === 'BANKA' || payMethod === 'HAVALE_EFT' || payMethod === 'FAST'
  const hasIban = !!detail.user.iban?.trim()
  const showPayButton = canManage && approval?.status === 'APPROVED' && summary.kalan > 0 && detail.user.isActive
  const canSubmitPay = showPayButton && (hasIban || !isBankPay)

  return (
    <>
      <Row className="g-2 mb-3">
        <Col><strong>{detail.user.name}</strong> — {detail.period.label}</Col>
        <Col xs="auto">
          {canManage && approval?.status === 'DRAFT' && <Button size="sm" variant="outline-primary" onClick={() => handleApprove('submit')}>Onaya gönder</Button>}
          {canManage && approval?.status === 'PENDING_APPROVAL' && <Button size="sm" variant="primary" onClick={() => handleApprove('approve')}>Onayla</Button>}
          {showPayButton && <Button size="sm" variant="success" className="ms-1" onClick={() => { setPayAmount(String(summary.kalan)); setShowPay(true) }}>Öde</Button>}
        </Col>
      </Row>
      <Row className="g-2 mb-3">
        <Col><Card className="mb-0"><Card.Body className="py-2">Toplam Hakediş: {formatMoney(summary.toplamHakedis)} | Kesinti: {formatMoney(summary.toplamKesinti)} | Net: {formatMoney(summary.net)} | Ödenen: {formatMoney(summary.odenen)} | Kalan: {formatMoney(summary.kalan)}</Card.Body></Card></Col>
      </Row>

      <Tab.Container defaultActiveKey="maas">
        <Nav variant="tabs">
          <Nav.Item><Nav.Link eventKey="maas">Maaş (Bordro)</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="prim">Prim</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="masraf">Masraf iadesi</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="kesinti">Kesintiler</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="odeme">Ödeme geçmişi</Nav.Link></Nav.Item>
        </Nav>
        <Tab.Content className="border p-2 mt-2">
          <Tab.Pane eventKey="maas">
            {detail.maas ? (
              <p>Brüt: {formatMoney(detail.maas.totalBrut)} — Kesintiler: {formatMoney(detail.maas.totalDeductions)} — Net: {formatMoney(detail.maas.payableNet)}</p>
            ) : <p className="text-muted">Bordro kaydı yok.</p>}
          </Tab.Pane>
          <Tab.Pane eventKey="prim">
            {detail.prim.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Kural</th><th className="text-end">Matrah</th><th className="text-end">Tutar</th></tr></thead>
                <tbody>
                  {detail.prim.map((p) => <tr key={p.id}><td>{p.ruleName}</td><td className="text-end">{formatMoney(p.matrahAmount)}</td><td className="text-end">{formatMoney(p.amount)}</td></tr>)}
                </tbody>
              </Table>
            ) : <p className="text-muted">Prim kalemi yok.</p>}
          </Tab.Pane>
          <Tab.Pane eventKey="masraf">
            {detail.masraf.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Tarih</th><th>Kategori</th><th className="text-end">Tutar</th></tr></thead>
                <tbody>
                  {detail.masraf.map((m) => <tr key={m.id}><td>{new Date(m.expenseDate).toLocaleDateString('tr-TR')}</td><td>{m.category}</td><td className="text-end">{formatMoney(m.amount)}</td></tr>)}
                </tbody>
              </Table>
            ) : <p className="text-muted">Masraf iadesi yok.</p>}
          </Tab.Pane>
          <Tab.Pane eventKey="kesinti">
            {detail.maas?.deductions && detail.maas.deductions.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Tür</th><th className="text-end">Tutar</th><th>Açıklama</th></tr></thead>
                <tbody>
                  {detail.maas.deductions.map((d, i) => <tr key={i}><td>{d.type}</td><td className="text-end">{formatMoney(d.amount)}</td><td>{d.description || '-'}</td></tr>)}
                </tbody>
              </Table>
            ) : <p className="text-muted">Kesinti yok.</p>}
          </Tab.Pane>
          <Tab.Pane eventKey="odeme">
            {detail.odemeGecmisi.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Tarih</th><th>Hesap</th><th className="text-end">Tutar</th><th>Yöntem</th></tr></thead>
                <tbody>
                  {detail.odemeGecmisi.map((o) => <tr key={o.id}><td>{new Date(o.transactionDate).toLocaleDateString('tr-TR')}</td><td>{o.accountName}</td><td className="text-end">{formatMoney(o.netAmount)}</td><td>{o.paymentMethod}</td></tr>)}
                </tbody>
              </Table>
            ) : <p className="text-muted">Ödeme yok.</p>}
          </Tab.Pane>
        </Tab.Content>
      </Tab.Container>

      <Modal show={showPay} onHide={() => setShowPay(false)}>
        <Modal.Header closeButton><Modal.Title>Hakediş ödemesi</Modal.Title></Modal.Header>
        <Modal.Body>
          {!detail.user.isActive && <p className="text-danger small">Pasif personel için ödeme yapılamaz.</p>}
          {!hasIban && isBankPay && <p className="text-warning small">Banka ödemesi için personelin IBAN bilgisi zorunludur. Nakit seçin veya IBAN tanımlayın.</p>}
          <Form.Group className="mb-2">
            <Form.Label>Ödenecek tutar *</Form.Label>
            <Form.Control type="number" min={0} step={0.01} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="0.00" />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Hesap (Kasa/Banka) *</Form.Label>
            <Form.Select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
              <option value="">Seçin</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.type || 'KASA'})</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Ödeme yöntemi</Form.Label>
            <Form.Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="NAKIT">Nakit</option>
              <option value="HAVALE_EFT">Havale/EFT</option>
              <option value="FAST">FAST</option>
              <option value="POS">POS</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Açıklama</Form.Label>
            <Form.Control value={payDesc} onChange={(e) => setPayDesc(e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label className="text-muted small">Dekont ekle (ileride)</Form.Label>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowPay(false)}>İptal</Button>
          <Button variant="primary" onClick={handlePay} disabled={saving || !canSubmitPay}>{saving ? 'Kaydediliyor...' : 'Ödemeyi kaydet'}</Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
