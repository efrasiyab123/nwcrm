'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'

type AccountRow = { id: string; name: string; type: string }
type Row = { userId: string; userName: string; periodId: string; periodLabel: string; odenecekNet: number; odenen: number; kalan: number; status: string; iban: string | null; isActive: boolean }

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

type Props = { periodId: string; setPeriodId: (id: string) => void }

export default function HakedisOdemeView({ periodId, setPeriodId }: Props) {
  const [periods, setPeriods] = useState<{ id: string; year: number; month: number }[]>([])
  const [list, setList] = useState<Row[]>([])
  const [accounts, setAccounts] = useState<AccountRow[]>([])
  const [loading, setLoading] = useState(false)
  const [payingUserId, setPayingUserId] = useState<string | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payAccountId, setPayAccountId] = useState('')
  const [payMethod, setPayMethod] = useState('HAVALE_EFT')
  const [payDesc, setPayDesc] = useState('')
  const [saving, setSaving] = useState(false)
  const [showBatch, setShowBatch] = useState(false)
  const [batchAccountId, setBatchAccountId] = useState('')
  const [batchMethod, setBatchMethod] = useState('HAVALE_EFT')
  const [batchDesc, setBatchDesc] = useState('')
  const [batchAmounts, setBatchAmounts] = useState<Record<string, number>>({})
  const [batchSaving, setBatchSaving] = useState(false)

  useEffect(() => {
    fetch('/api/finans/hakedis/periods').then((r) => r.json()).then((d) => Array.isArray(d) && setPeriods(d))
    fetch('/api/finans/accounts?activeOnly=true').then((r) => r.json()).then((d) => Array.isArray(d) && setAccounts(d.map((a: { id: string; name: string; type?: string }) => ({ id: a.id, name: a.name, type: a.type || 'KASA' }))))
  }, [])

  useEffect(() => {
    if (!periodId) { setList([]); return }
    setLoading(true)
    fetch(`/api/finans/hakedis/list?periodId=${encodeURIComponent(periodId)}&paymentPending=1`)
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false))
  }, [periodId])

  const selectedAccount = accounts.find((a) => a.id === payAccountId)
  const isBankPay = selectedAccount?.type === 'BANKA' || payMethod === 'HAVALE_EFT' || payMethod === 'FAST'
  const payingRow = payingUserId ? list.find((r) => r.userId === payingUserId) : null
  const canSinglePay = payingRow && (payingRow.isActive && (payingRow.iban || !isBankPay))

  const handlePay = (row: Row) => {
    setPayingUserId(row.userId)
    setPayAmount(String(row.kalan))
    setPayAccountId('')
  }

  const submitPay = () => {
    if (!payingUserId || !periodId || !payAccountId) { toast.warning('Hesap seçin'); return }
    const amt = Number(payAmount)
    if (amt <= 0) { toast.warning('Tutar girin'); return }
    if (payingRow && isBankPay && !payingRow.iban) { toast.error('Banka ödemesi için personelin IBAN bilgisi zorunludur'); return }
    setSaving(true)
    fetch('/api/finans/hakedis/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: payingUserId, periodId, accountId: payAccountId, paymentMethod: payMethod, amount: amt, description: payDesc || undefined }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Ödeme kaydedildi.')
        setPayingUserId(null)
        setLoading(true)
        fetch(`/api/finans/hakedis/list?periodId=${encodeURIComponent(periodId)}&paymentPending=1`)
          .then((r) => r.json())
          .then((d) => setList(Array.isArray(d) ? d : []))
          .finally(() => setLoading(false))
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const openBatchModal = () => {
    const amounts: Record<string, number> = {}
    list.forEach((r) => { amounts[r.userId] = r.kalan })
    setBatchAmounts(amounts)
    setBatchAccountId('')
    setBatchMethod('HAVALE_EFT')
    setBatchDesc('')
    setShowBatch(true)
  }

  const batchAccount = accounts.find((a) => a.id === batchAccountId)
  const batchIsBank = batchAccount?.type === 'BANKA' || batchMethod === 'HAVALE_EFT' || batchMethod === 'FAST'
  const batchEligible = list.filter((r) => r.isActive && (r.iban || !batchIsBank) && (batchAmounts[r.userId] ?? 0) > 0)

  const submitBatch = () => {
    if (!periodId || !batchAccountId) { toast.warning('Hesap seçin'); return }
    const items = batchEligible.map((r) => ({ userId: r.userId, amount: batchAmounts[r.userId] ?? r.kalan }))
    if (items.length === 0) { toast.warning('Ödenecek personel yok (IBAN/pasif kontrolü).'); return }
    setBatchSaving(true)
    fetch('/api/finans/hakedis/pay-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodId, accountId: batchAccountId, paymentMethod: batchMethod, description: batchDesc || undefined, items }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        const errCount = data.errors?.length ?? 0
        if (data.created > 0) toast.success(`${data.created} ödeme kaydedildi.`)
        if (errCount > 0) toast.warning(`${errCount} kalem atlandı: ${(data.errors as { message: string }[]).map((e: { message: string }) => e.message).join(', ')}`)
        setShowBatch(false)
        setLoading(true)
        fetch(`/api/finans/hakedis/list?periodId=${encodeURIComponent(periodId)}&paymentPending=1`)
          .then((r) => r.json())
          .then((d) => setList(Array.isArray(d) ? d : []))
          .finally(() => setLoading(false))
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setBatchSaving(false))
  }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <Form.Group>
            <Form.Label className="small">Dönem</Form.Label>
            <Form.Select value={periodId} onChange={(e) => setPeriodId(e.target.value)} style={{ maxWidth: 200 }}>
              <option value="">Seçin</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>{p.year}-{String(p.month).padStart(2, '0')}</option>
              ))}
            </Form.Select>
          </Form.Group>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header className="d-flex justify-content-between align-items-center">
          <strong>Ödemeye hazır (onaylı, kalan &gt; 0)</strong>
          {list.length > 0 && (
            <Button size="sm" variant="primary" onClick={openBatchModal}>Tek tık toplu ödeme</Button>
          )}
        </Card.Header>
        <Card.Body className="p-0">
          {!periodId ? (
            <p className="text-muted p-3 mb-0">Dönem seçin.</p>
          ) : loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <Table size="sm" className="mb-0">
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Dönem</th>
                  <th className="text-end">Ödenecek net</th>
                  <th className="text-end">Ödenen</th>
                  <th className="text-end">Kalan</th>
                  <th>IBAN</th>
                  <th>Durum</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={`${r.userId}-${r.periodId}`}>
                    <td>{r.userName}</td>
                    <td>{r.periodLabel}</td>
                    <td className="text-end">{formatMoney(r.odenecekNet)}</td>
                    <td className="text-end">{formatMoney(r.odenen)}</td>
                    <td className="text-end fw-bold">{formatMoney(r.kalan)}</td>
                    <td>{r.iban ? 'Var' : <span className="text-warning">Yok</span>}</td>
                    <td>{!r.isActive && <span className="badge bg-secondary">Pasif</span>}</td>
                    <td>
                      <Button size="sm" variant="outline-success" onClick={() => handlePay(r)} disabled={!r.isActive}>Öde</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      <Modal show={!!payingUserId} onHide={() => setPayingUserId(null)}>
        <Modal.Header closeButton><Modal.Title>Hakediş ödemesi</Modal.Title></Modal.Header>
        <Modal.Body>
          {payingRow && !payingRow.isActive && <p className="text-danger small">Pasif personel için ödeme yapılamaz.</p>}
          {payingRow && isBankPay && !payingRow.iban && <p className="text-warning small">Banka ödemesi için personelin IBAN bilgisi zorunludur. Nakit seçin veya IBAN tanımlayın.</p>}
          <Form.Group className="mb-2">
            <Form.Label>Ödenecek tutar *</Form.Label>
            <Form.Control type="number" min={0} step={0.01} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="0.00" />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Hesap (Kasa/Banka) *</Form.Label>
            <Form.Select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
              <option value="">Seçin</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.type})</option>)}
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
          <Button variant="secondary" onClick={() => setPayingUserId(null)}>İptal</Button>
          <Button variant="primary" onClick={submitPay} disabled={saving || !canSinglePay}>{saving ? 'Kaydediliyor...' : 'Ödemeyi kaydet'}</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showBatch} onHide={() => setShowBatch(false)} size="lg">
        <Modal.Header closeButton><Modal.Title>Toplu ödeme</Modal.Title></Modal.Header>
        <Modal.Body>
          {batchIsBank && list.some((r) => r.isActive && !r.iban) && <p className="text-warning small">IBANı olmayan personel toplu ödemeye dahil edilmeyecek.</p>}
          <Form.Group className="mb-2">
            <Form.Label>Hesap *</Form.Label>
            <Form.Select value={batchAccountId} onChange={(e) => setBatchAccountId(e.target.value)}>
              <option value="">Seçin</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.type})</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Ödeme yöntemi</Form.Label>
            <Form.Select value={batchMethod} onChange={(e) => setBatchMethod(e.target.value)}>
              <option value="NAKIT">Nakit</option>
              <option value="HAVALE_EFT">Havale/EFT</option>
              <option value="FAST">FAST</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Açıklama</Form.Label>
            <Form.Control value={batchDesc} onChange={(e) => setBatchDesc(e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
          <p className="small text-muted">Ödenecek tutarlar (düzenleyebilirsiniz). Pasif ve IBANsız (banka seçiliyse) satırlar atlanır.</p>
          <div className="table-responsive">
            <Table size="sm">
              <thead><tr><th>Personel</th><th className="text-end">Kalan</th><th className="text-end">Ödenecek tutar</th></tr></thead>
              <tbody>
                {list.map((r) => {
                  const eligible = r.isActive && (r.iban || !batchIsBank)
                  return (
                    <tr key={r.userId}>
                      <td>{r.userName} {!r.isActive && <span className="badge bg-secondary">Pasif</span>} {batchIsBank && !r.iban && <span className="text-warning">IBAN yok</span>}</td>
                      <td className="text-end">{formatMoney(r.kalan)}</td>
                      <td className="text-end">
                        {eligible ? <Form.Control type="number" min={0} step={0.01} size="sm" style={{ width: 120 }} value={batchAmounts[r.userId] ?? r.kalan} onChange={(e) => setBatchAmounts((prev) => ({ ...prev, [r.userId]: Number(e.target.value) || 0 }))} /> : '-'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
          </div>
          <p className="small mb-0">Toplam {batchEligible.length} personel ödenecek.</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowBatch(false)}>İptal</Button>
          <Button variant="primary" onClick={submitBatch} disabled={batchSaving || !batchAccountId || batchEligible.length === 0}>{batchSaving ? 'İşleniyor...' : 'Toplu ödemeyi kaydet'}</Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
