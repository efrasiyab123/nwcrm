'use client'

import { useEffect, useState } from 'react'
import { Card, Table, Badge, Form, Button } from 'react-bootstrap'

type Invoice = {
  id: string
  type: string
  documentType: string
  series: string | null
  number: string | null
  invoiceDate: string
  dueDate: string
  totalMatrah: number
  totalVat: number
  totalAmount: number
  paidAmount: number
  status: string
  cashCari: { id: string; name: string; vknTckn: string | null }
}

type Cari = { id: string; name: string }

type Props = { onNavigateToCreate?: () => void }

export default function FaturaListView({ onNavigateToCreate }: Props) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [caris, setCaris] = useState<Cari[]>([])
  const [loading, setLoading] = useState(true)
  const [filterCari, setFilterCari] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterType, setFilterType] = useState('')

  useEffect(() => {
    fetch('/api/finans/caris')
      .then((r) => r.json())
      .then((data) => setCaris(Array.isArray(data) ? data : []))
      .catch(() => setCaris([]))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filterCari) params.set('cashCariId', filterCari)
    if (filterStatus) params.set('status', filterStatus)
    if (filterType) params.set('type', filterType)
    fetch(`/api/finans/invoices?${params}`)
      .then((r) => r.json())
      .then((data) => setInvoices(Array.isArray(data) ? data : []))
      .catch(() => setInvoices([]))
      .finally(() => setLoading(false))
  }, [filterCari, filterStatus, filterType])

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
  const formatDate = (d: string) => new Date(d).toLocaleDateString('tr-TR')

  const statusBadge: Record<string, string> = {
    DRAFT: 'secondary',
    ISSUED: 'primary',
    PARTIALLY_PAID: 'warning',
    PAID: 'success',
    CANCELLED: 'danger',
    REFUNDED: 'info',
  }

  return (
    <Card>
      <Card.Body>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <Form.Select style={{ width: 160 }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">Tüm tip</option>
            <option value="SATIS">Satış</option>
            <option value="ALIS">Alış</option>
          </Form.Select>
          <Form.Select style={{ width: 160 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Tüm durum</option>
            <option value="DRAFT">Taslak</option>
            <option value="ISSUED">Kesildi</option>
            <option value="PARTIALLY_PAID">Kısmi Ödendi</option>
            <option value="PAID">Ödendi</option>
            <option value="CANCELLED">İptal</option>
            <option value="REFUNDED">İade</option>
          </Form.Select>
          <Form.Select style={{ width: 200 }} value={filterCari} onChange={(e) => setFilterCari(e.target.value)}>
            <option value="">Tüm cari</option>
            {caris.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Form.Select>
          {onNavigateToCreate && (
            <Button variant="primary" size="sm" onClick={onNavigateToCreate}>Yeni Fatura</Button>
          )}
        </div>
        {loading ? (
          <p className="text-muted">Yükleniyor...</p>
        ) : (
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Tip</th>
                <th>Belge</th>
                <th>Seri/No</th>
                <th>Cari</th>
                <th>VKN/TCKN</th>
                <th className="text-end">Matrah</th>
                <th className="text-end">KDV</th>
                <th className="text-end">Toplam</th>
                <th className="text-end">Ödenen</th>
                <th className="text-end">Kalan</th>
                <th>Vade</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr><td colSpan={14} className="text-muted">Fatura yok.</td></tr>
              ) : (
                invoices.map((inv) => {
                  const kalan = inv.totalAmount - inv.paidAmount
                  return (
                    <tr key={inv.id}>
                      <td>{formatDate(inv.invoiceDate)}</td>
                      <td>{inv.type === 'SATIS' ? 'Satış' : 'Alış'}</td>
                      <td>{inv.documentType === 'EFATURA' ? 'e-Fatura' : inv.documentType === 'EARSIV' ? 'e-Arşiv' : 'Kağıt'}</td>
                      <td>{inv.series || ''}/{inv.number || ''}</td>
                      <td>{inv.cashCari?.name || '-'}</td>
                      <td>{inv.cashCari?.vknTckn || '-'}</td>
                      <td className="text-end">{formatMoney(inv.totalMatrah)}</td>
                      <td className="text-end">{formatMoney(inv.totalVat)}</td>
                      <td className="text-end">{formatMoney(inv.totalAmount)}</td>
                      <td className="text-end">{formatMoney(inv.paidAmount)}</td>
                      <td className="text-end">{formatMoney(kalan)}</td>
                      <td>{formatDate(inv.dueDate)}</td>
                      <td><Badge bg={statusBadge[inv.status] || 'secondary'}>{inv.status}</Badge></td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
