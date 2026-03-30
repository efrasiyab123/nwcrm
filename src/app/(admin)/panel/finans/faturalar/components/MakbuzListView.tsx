'use client'

import { useEffect, useState } from 'react'
import { Card, Table, Badge, Form, Button } from 'react-bootstrap'

type Receipt = {
  id: string
  type: string
  receiptNo: string | null
  receiptDate: string
  amount: number
  paymentMethod: string
  description: string | null
  status: string
  cashCari: { id: string; name: string }
  account: { id: string; name: string; type: string }
  invoicePayments: Array<{ allocatedAmount: number; invoice: { id: string; series: string | null; number: string | null } }>
}

type Props = { onNavigateToCreate?: () => void }

export default function MakbuzListView({ onNavigateToCreate }: Props) {
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [loading, setLoading] = useState(true)
  const [filterType, setFilterType] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filterType) params.set('type', filterType)
    if (filterStatus) params.set('status', filterStatus)
    fetch(`/api/finans/receipts?${params}`)
      .then((r) => r.json())
      .then((data) => setReceipts(Array.isArray(data) ? data : []))
      .catch(() => setReceipts([]))
      .finally(() => setLoading(false))
  }, [filterType, filterStatus])

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
  const formatDate = (d: string) => new Date(d).toLocaleDateString('tr-TR')

  const statusBadge: Record<string, string> = {
    DRAFT: 'secondary',
    APPROVED: 'info',
    POSTED: 'success',
    CANCELLED: 'danger',
  }
  const paymentLabels: Record<string, string> = {
    NAKIT: 'Nakit',
    HAVALE_EFT: 'Havale/EFT',
    FAST: 'FAST',
    POS: 'POS',
    CEK: 'Çek',
    SENET: 'Senet',
  }

  return (
    <Card>
      <Card.Body>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <Form.Select style={{ width: 140 }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">Tüm tür</option>
            <option value="TAHSILAT">Tahsilat</option>
            <option value="ODEME">Ödeme</option>
          </Form.Select>
          <Form.Select style={{ width: 140 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Tüm durum</option>
            <option value="DRAFT">Taslak</option>
            <option value="APPROVED">Onaylı</option>
            <option value="POSTED">Muhasebeleşti</option>
            <option value="CANCELLED">İptal</option>
          </Form.Select>
          {onNavigateToCreate && (
            <Button variant="primary" size="sm" onClick={onNavigateToCreate}>Yeni Makbuz</Button>
          )}
        </div>
        {loading ? (
          <p className="text-muted">Yükleniyor...</p>
        ) : (
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Tür</th>
                <th>Makbuz No</th>
                <th>Cari</th>
                <th>Ödeme yöntemi</th>
                <th>Hesap</th>
                <th className="text-end">Tutar</th>
                <th>Açıklama</th>
                <th>Bağlı faturalar</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {receipts.length === 0 ? (
                <tr><td colSpan={10} className="text-muted">Makbuz yok.</td></tr>
              ) : (
                receipts.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(r.receiptDate)}</td>
                    <td>{r.type === 'TAHSILAT' ? 'Tahsilat' : 'Ödeme'}</td>
                    <td>{r.receiptNo || '-'}</td>
                    <td>{r.cashCari?.name || '-'}</td>
                    <td>{paymentLabels[r.paymentMethod] || r.paymentMethod}</td>
                    <td>{r.account?.name || '-'}</td>
                    <td className="text-end">{formatMoney(r.amount)}</td>
                    <td>{r.description || '-'}</td>
                    <td>
                      {r.invoicePayments?.length
                        ? r.invoicePayments.map((ip) => `${ip.invoice?.series || ''}/${ip.invoice?.number || ''} (${formatMoney(ip.allocatedAmount)})`).join(', ')
                        : '-'}
                    </td>
                    <td><Badge bg={statusBadge[r.status] || 'secondary'}>{r.status}</Badge></td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
