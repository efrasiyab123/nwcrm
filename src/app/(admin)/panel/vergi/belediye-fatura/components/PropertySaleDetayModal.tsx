'use client'

import { useState, useEffect } from 'react'
import { Modal, Button, Table, Badge } from 'react-bootstrap'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  TAPU_BEKLENIYOR: 'Tapu bekleniyor',
  TAPU_GERCEKLESTI: 'Tapu gerçekleşti',
  FATURA_KESILDI: 'Fatura kesildi',
  KISMI_TAHSIL_EDILDI: 'Kısmi tahsil',
  TAHSIL_EDILDI: 'Tahsil edildi',
  IPTAL: 'İptal',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 2 }).format(n)
}

type Props = {
  saleId: string
  onClose: () => void
  onIssueInvoice: () => void
  issueLoading: boolean
}

type SaleDetail = {
  id: string
  status: string
  satisBedeli: number
  currency: string
  tapuTarihi: string | null
  faturaKesimTarihi: string | null
  kdvOrani: number
  kdvDahil: boolean
  netAmount: number
  totalVat: number
  totalAmount: number
  paidAmount: number
  portfoyRef: string | null
  pesinTaksit: string
  notes: string | null
  property: { id: string; title: string; type: string; propertyType: string }
  cashCari: { id: string; name: string; vknTckn: string | null }
  defaultAccount: { id: string; name: string } | null
  invoice: {
    id: string
    series: string | null
    number: string | null
    totalAmount: number
    paidAmount: number
    status: string
    payments: { allocatedAmount: number; receipt: { id: string; receiptNo: string | null; receiptDate: string; amount: number } | null }[]
  } | null
  installments: { id: string; vadeTarihi: string; tutar: number; odendi: boolean; odemeTarihi: string | null }[]
}

export default function PropertySaleDetayModal({ saleId, onClose, onIssueInvoice, issueLoading }: Props) {
  const [sale, setSale] = useState<SaleDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/finans/property-sales/${saleId}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setSale(d) })
      .finally(() => setLoading(false))
  }, [saleId])

  return (
    <Modal show onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>Taşınmaz satış detayı</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && !sale && <p className="text-muted">Kayıt bulunamadı.</p>}
        {!loading && sale && (
          <>
            <div className="mb-3">
              <strong>{sale.property?.title}</strong>
              {sale.portfoyRef && <span className="text-muted ms-2">({sale.portfoyRef})</span>}
              <Badge className="ms-2" bg={sale.status === 'TAHSIL_EDILDI' ? 'success' : sale.status === 'IPTAL' ? 'danger' : 'secondary'}>
                {STATUS_LABELS[sale.status] ?? sale.status}
              </Badge>
            </div>
            <Table size="sm" className="mb-3">
              <tbody>
                <tr><td className="text-muted">Alıcı</td><td>{sale.cashCari?.name}</td></tr>
                <tr><td className="text-muted">Satış bedeli</td><td>{formatMoney(sale.satisBedeli, sale.currency)}</td></tr>
                <tr><td className="text-muted">Tapu tarihi</td><td>{sale.tapuTarihi ? new Date(sale.tapuTarihi).toLocaleDateString('tr-TR') : '—'}</td></tr>
                <tr><td className="text-muted">Net / KDV / Toplam</td><td>{formatMoney(sale.netAmount, sale.currency)} / {formatMoney(sale.totalVat, sale.currency)} / {formatMoney(sale.totalAmount, sale.currency)}</td></tr>
                <tr><td className="text-muted">Tahsilat</td><td>{formatMoney(sale.paidAmount, sale.currency)} / {formatMoney(sale.totalAmount, sale.currency)}</td></tr>
                {sale.invoice && (
                  <tr>
                    <td className="text-muted">Fatura</td>
                    <td>
                      <a href={`/panel/finans/faturalar?highlight=${sale.invoice.id}`}>
                        {[sale.invoice.series, sale.invoice.number].filter(Boolean).join('/') || sale.invoice.id.slice(-8)}
                      </a>
                      {' '}({sale.invoice.status})
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
            {sale.pesinTaksit === 'TAKSIT' && sale.installments?.length > 0 && (
              <div className="mb-3">
                <strong>Taksitler</strong>
                <Table size="sm" className="mt-1">
                  <thead><tr><th>Vade</th><th className="text-end">Tutar</th><th>Durum</th></tr></thead>
                  <tbody>
                    {sale.installments.map((i) => (
                      <tr key={i.id}>
                        <td>{new Date(i.vadeTarihi).toLocaleDateString('tr-TR')}</td>
                        <td className="text-end">{formatMoney(i.tutar, sale.currency)}</td>
                        <td>{i.odendi ? 'Ödendi' : 'Bekliyor'}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
            {sale.invoice?.payments && sale.invoice.payments.length > 0 && (
              <div className="mb-3">
                <strong>Tahsilatlar</strong>
                <ul className="small mb-0">
                  {sale.invoice.payments.map((p, idx) => (
                    <li key={p.receipt?.id ?? `pay-${idx}`}>
                      {p.receipt?.receiptNo ?? p.receipt?.id?.slice(-8) ?? '-'} — {p.receipt?.receiptDate ? new Date(p.receipt.receiptDate).toLocaleDateString('tr-TR') : '-'} — {formatMoney(p.allocatedAmount, sale.currency)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {sale.notes && <p className="small text-muted mb-0">Not: {sale.notes}</p>}
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        {!loading && sale && !sale.invoice && sale.status !== 'IPTAL' && (
          <Button variant="success" onClick={onIssueInvoice} disabled={issueLoading}>
            {issueLoading ? 'Kesiliyor...' : 'Fatura Kes'}
          </Button>
        )}
        {sale?.invoice && (
          <Button variant="outline-primary" href={`/panel/finans/faturalar?highlight=${sale.invoice.id}`} target="_blank" rel="noopener noreferrer">
            Faturaya git
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>Kapat</Button>
      </Modal.Footer>
    </Modal>
  )
}
