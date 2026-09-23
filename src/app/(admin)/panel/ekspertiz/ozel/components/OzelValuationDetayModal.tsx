'use client'

import { useState, useEffect, useRef } from 'react'
import { Modal, Button, Table, Badge, Form } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  REQUESTED: 'Talep alındı',
  ASSIGNED: 'Sorumlu atandı',
  IN_PROGRESS: 'Süreçte',
  WAITING_INFO: 'Bilgi bekleniyor',
  COMPLETED: 'Tamamlandı',
  REPORT_READY: 'Rapor hazır',
  DELIVERED: 'Teslim edildi',
  CANCELLED: 'İptal',
}

const PAYMENT_LABELS: Record<string, string> = {
  PAYMENT_NOT_REQUIRED: 'Ücret yok',
  PAYMENT_PENDING: 'Beklemede',
  INVOICED: 'Faturalandı',
  PAID: 'Ödendi',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Props = {
  requestId: string
  onClose: () => void
  onRefresh: () => void
}

type RequestDetail = {
  id: string
  propertyId: string
  requestDate: string
  deadline: string | null
  channel: string
  purpose: string
  priority: string
  status: string
  paymentStatus: string
  notes: string | null
  region: string | null
  emsalList: unknown
  avgUnitPrice: number | null
  locationScore: number | null
  buildingAgeScore: number | null
  transportScore: number | null
  riskScore: number | null
  totalScore: number | null
  suggestedSaleMin: number | null
  suggestedSaleMax: number | null
  valuationAmount: number | null
  valuationCurrency: string
  valuationReason: string | null
  preparedBy: string | null
  approvedBy: string | null
  serviceFee: number | null
  vatRate: number | null
  totalFee: number | null
  invoiceRequired: boolean
  paymentMethod: string | null
  checklistTapu: boolean
  checklistFotograf: boolean
  checklistKonum: boolean
  checklistEmsal: boolean
  deliveredAt: string | null
  property: { id: string; title: string; address: string | null; city: string | null }
  requestedByType?: string
  cashCari: { id: string; name: string } | null
  customer: { id: string; adSoyad: string | null; firmaAdi: string | null } | null
  malikAdi: string | null
  assignedUser: { id: string; firstName: string | null; lastName: string | null; email: string } | null
  documents: { id: string; originalFileName: string; fileSize: number; versionNumber: number; isActiveVersion: boolean; uploadedAt: string }[]
}

function requesterLabel(d: RequestDetail): string {
  if (d.requestedByType === 'CARI' && d.cashCari?.name) return d.cashCari.name
  if ((d.requestedByType === 'CUSTOMER' || d.requestedByType === 'MALIK') && d.customer) return [d.customer.firmaAdi, d.customer.adSoyad].filter(Boolean).join(' / ') || '—'
  if (d.requestedByType === 'MALIK' && d.malikAdi?.trim()) return d.malikAdi.trim()
  if (d.cashCari?.name) return d.cashCari.name
  return '—'
}

export default function OzelValuationDetayModal({ requestId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<RequestDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadDetail = () => {
    setLoading(true)
    fetch(`/api/ekspertiz/private-valuations/${requestId}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setDetail(d) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDetail() }, [requestId])

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') { toast.error('Sadece PDF.'); return }
    if (file.size > 20 * 1024 * 1024) { toast.error('Max 20MB.'); return }
    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('pdf', file)
    fetch(`/api/ekspertiz/private-valuations/${requestId}/documents`, { method: 'POST', body: formData })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success(`PDF yüklendi (v${d.versionNumber}).`)
        loadDetail()
        onRefresh()
      })
      .catch((err) => toast.error(err.message))
      .finally(() => { setUploading(false); e.target.value = '' })
  }

  const channelLabel: Record<string, string> = { telefon: 'Telefon', whatsapp: 'WhatsApp', yuz_yuze: 'Yüz yüze', web: 'Web' }
  const purposeLabel: Record<string, string> = { satis_fiyat: 'Satış fiyat', yatirim: 'Yatırım analizi', kredi_on: 'Kredi ön değerlendirme', ortaklik_devir: 'Ortaklık/devir', diger: 'Diğer' }

  return (
    <Modal show onHide={onClose} size="lg" scrollable>
      <Modal.Header closeButton>
        <Modal.Title>Özel değerleme talep detayı</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && !detail && <p className="text-muted">Kayıt bulunamadı.</p>}
        {!loading && detail && (
          <>
            <div className="mb-3">
              <strong>{detail.property?.title}</strong>
              <Badge className="ms-2" bg={detail.status === 'DELIVERED' ? 'success' : detail.status === 'CANCELLED' ? 'danger' : 'secondary'}>
                {STATUS_LABELS[detail.status] ?? detail.status}
              </Badge>
              <Badge className="ms-1" bg="secondary">{PAYMENT_LABELS[detail.paymentStatus] ?? detail.paymentStatus}</Badge>
              {detail.priority === 'acil' && <Badge bg="warning" className="ms-1">Acil</Badge>}
            </div>

            <Table size="sm" className="mb-3">
              <tbody>
                <tr><td className="text-muted">Talep eden</td><td>{requesterLabel(detail)}</td></tr>
                <tr><td className="text-muted">Talep tarihi</td><td>{new Date(detail.requestDate).toLocaleDateString('tr-TR')}</td></tr>
                <tr><td className="text-muted">Son teslim</td><td>{detail.deadline ? new Date(detail.deadline).toLocaleDateString('tr-TR') : '—'}</td></tr>
                <tr><td className="text-muted">Kanal / Amaç</td><td>{channelLabel[detail.channel] ?? detail.channel} / {purposeLabel[detail.purpose] ?? detail.purpose}</td></tr>
                <tr><td className="text-muted">Sorumlu</td><td>{detail.assignedUser ? [detail.assignedUser.firstName, detail.assignedUser.lastName].filter(Boolean).join(' ') : '—'}</td></tr>
                <tr><td className="text-muted">Kontrol</td><td>{detail.checklistTapu ? 'Tapu ✓ ' : ''}{detail.checklistFotograf ? 'Foto ✓ ' : ''}{detail.checklistKonum ? 'Konum ✓ ' : ''}{detail.checklistEmsal ? 'Emsal ✓' : ''} {!detail.checklistTapu && !detail.checklistFotograf && !detail.checklistKonum && !detail.checklistEmsal && '—'}</td></tr>
                {detail.region && <tr><td className="text-muted">Bölge</td><td>{detail.region}</td></tr>}
                {(detail.suggestedSaleMin != null || detail.suggestedSaleMax != null) && (
                  <tr><td className="text-muted">Önerilen satış aralığı</td><td>{detail.suggestedSaleMin != null ? formatMoney(detail.suggestedSaleMin, detail.valuationCurrency) : '—'} – {detail.suggestedSaleMax != null ? formatMoney(detail.suggestedSaleMax, detail.valuationCurrency) : '—'}</td></tr>
                )}
                {detail.valuationAmount != null && <tr><td className="text-muted">Nihai değer</td><td>{formatMoney(detail.valuationAmount, detail.valuationCurrency)}</td></tr>}
                {detail.valuationReason && <tr><td className="text-muted">Gerekçe</td><td>{detail.valuationReason}</td></tr>}
                {(detail.serviceFee != null || detail.totalFee != null) && (
                  <tr><td className="text-muted">Ücret</td><td>{detail.serviceFee != null ? formatMoney(detail.serviceFee) : '—'} {detail.totalFee != null && `(Toplam: ${formatMoney(detail.totalFee)})`}</td></tr>
                )}
                {detail.notes && <tr><td className="text-muted">Notlar</td><td>{detail.notes}</td></tr>}
              </tbody>
            </Table>

            {Array.isArray(detail.emsalList) && detail.emsalList.length > 0 && (
              <div className="mb-3">
                <strong>Emsal listesi</strong>
                <Table size="sm" className="mt-1">
                  <thead><tr><th>Adres</th><th>m²</th><th>Toplam</th><th>m² fiyat</th><th>Not</th></tr></thead>
                  <tbody>
                    {(detail.emsalList as { address?: string; sqm?: number; totalPrice?: number; unitPrice?: number; note?: string }[]).map((e, i) => (
                      <tr key={i}>
                        <td>{e.address ?? '—'}</td>
                        <td>{e.sqm ?? '—'}</td>
                        <td>{e.totalPrice != null ? formatMoney(e.totalPrice) : '—'}</td>
                        <td>{e.unitPrice != null ? formatMoney(e.unitPrice) : '—'}</td>
                        <td>{e.note ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}

            <div className="mb-3">
              <strong>Rapor PDF</strong>
              <div className="d-flex align-items-center gap-2 mt-1 mb-2">
                <input type="file" ref={fileInputRef} accept="application/pdf" className="d-none" onChange={handleUpload} />
                <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                  {uploading ? 'Yükleniyor...' : '+ PDF yükle'}
                </Button>
              </div>
              {detail.documents.length === 0 ? (
                <p className="text-warning small mb-0">Henüz PDF yüklenmemiş.</p>
              ) : (
                <Table size="sm">
                  <thead><tr><th>Versiyon</th><th>Dosya</th><th>Boyut</th><th>Tarih</th><th></th></tr></thead>
                  <tbody>
                    {detail.documents.map((d) => (
                      <tr key={d.id}>
                        <td>v{d.versionNumber}{d.isActiveVersion && <Badge bg="success" className="ms-1">Aktif</Badge>}</td>
                        <td>{d.originalFileName}</td>
                        <td>{(d.fileSize / 1024).toFixed(1)} KB</td>
                        <td>{new Date(d.uploadedAt).toLocaleString('tr-TR')}</td>
                        <td><a href={`/api/ekspertiz/private-valuations/documents/${d.id}/download`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary">İndir</a></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Kapat</Button>
      </Modal.Footer>
    </Modal>
  )
}
