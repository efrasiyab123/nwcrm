'use client'

import { useState, useEffect, useRef } from 'react'
import { Modal, Button, Table, Badge, Form } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_LABELS: Record<string, string> = {
  TASLAK: 'Taslak',
  ONAYLANDI: 'Onaylandı',
  GECERLI: 'Geçerli',
  SURESI_DOLDU: 'Süresi doldu',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Props = {
  valuationId: string
  onClose: () => void
  onRefresh: () => void
}

type ValuationDetail = {
  id: string
  propertyId: string
  bankName: string
  valuationCompany: string | null
  reportNo: string | null
  reportDate: string
  expiryDate: string | null
  valuationAmount: number
  currency: string
  valuationAmountTry: number | null
  suggestedLoanAmount: number | null
  ltvRatio: number | null
  grossArea: number | null
  netArea: number | null
  valuationMethod: string | null
  riskNote: string | null
  riskScore: number | null
  description: string | null
  status: string
  property: { id: string; title: string; address: string | null; city: string | null }
  documents: { id: string; fileName: string; originalFileName: string; fileSize: number; versionNumber: number; isActiveVersion: boolean; uploadedAt: string }[]
  saleComparison: { fark: number; farkOrani: number; label: string } | null
  valueTrend: { degerArtisi: number; oran: number } | null
  allValuations: { id: string; reportDate: string; valuationAmount: number; currency: string }[]
}

export default function ValuationDetayModal({ valuationId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<ValuationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadDetail = () => {
    setLoading(true)
    fetch(`/api/ekspertiz/valuations/${valuationId}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setDetail(d) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDetail() }, [valuationId])

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') {
      toast.error('Sadece PDF yükleyebilirsiniz.')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error('Dosya en fazla 20MB olabilir.')
      return
    }
    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('pdf', file)
    fetch(`/api/ekspertiz/valuations/${valuationId}/documents`, {
      method: 'POST',
      body: formData,
    })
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

  const downloadUrl = (docId: string) => `/api/ekspertiz/valuations/documents/${docId}/download`

  const isExpired = detail?.expiryDate && new Date(detail.expiryDate) < new Date()
  const ltvWarning = detail?.ltvRatio != null && (detail.ltvRatio > 80)

  return (
    <Modal show onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>Değerleme detayı</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && !detail && <p className="text-muted">Kayıt bulunamadı.</p>}
        {!loading && detail && (
          <>
            <div className="mb-3">
              <strong>{detail.property?.title}</strong>
              <Badge className="ms-2" bg={detail.status === 'SURESI_DOLDU' ? 'danger' : detail.status === 'GECERLI' ? 'success' : 'secondary'}>
                {STATUS_LABELS[detail.status] ?? detail.status}
              </Badge>
              {isExpired && <Badge bg="danger" className="ms-1">Ekspertiz süresi doldu</Badge>}
            </div>

            <Table size="sm" className="mb-3">
              <tbody>
                <tr><td className="text-muted">Banka / Firma</td><td>{detail.bankName}{detail.valuationCompany ? ` / ${detail.valuationCompany}` : ''}</td></tr>
                <tr><td className="text-muted">Rapor no</td><td>{detail.reportNo ?? '—'}</td></tr>
                <tr><td className="text-muted">Rapor tarihi</td><td>{new Date(detail.reportDate).toLocaleDateString('tr-TR')}</td></tr>
                <tr><td className="text-muted">Geçerlilik bitiş</td><td>{detail.expiryDate ? new Date(detail.expiryDate).toLocaleDateString('tr-TR') : '—'}</td></tr>
                <tr><td className="text-muted">Ekspertiz değeri</td><td>{formatMoney(detail.valuationAmount, detail.currency)}{detail.valuationAmountTry != null ? ` (${formatMoney(detail.valuationAmountTry, 'TRY')} TRY)` : ''}</td></tr>
                <tr><td className="text-muted">Önerilen kredi limiti</td><td>{detail.suggestedLoanAmount != null ? formatMoney(detail.suggestedLoanAmount, detail.currency) : '—'}</td></tr>
                <tr><td className="text-muted">LTV oranı</td><td>{detail.ltvRatio != null ? `%${detail.ltvRatio}` : '—'}{ltvWarning && <span className="text-danger ms-2">(%80 üzeri yüksek risk)</span>}</td></tr>
                {(detail.grossArea != null || detail.netArea != null) && (
                  <tr><td className="text-muted">Brüt / Net alan</td><td>{detail.grossArea ?? '—'} / {detail.netArea ?? '—'} m²</td></tr>
                )}
                {detail.valuationMethod && <tr><td className="text-muted">Değerleme yöntemi</td><td>{detail.valuationMethod}</td></tr>}
                {detail.riskNote && <tr><td className="text-muted">Risk notu</td><td>{detail.riskNote}</td></tr>}
                {detail.description && <tr><td className="text-muted">Açıklama</td><td>{detail.description}</td></tr>}
              </tbody>
            </Table>

            {detail.saleComparison && (
              <div className="mb-3 p-2 rounded bg-light">
                <strong>Satış – Ekspertiz karşılaştırması</strong>
                <p className="mb-0 small">{detail.saleComparison.label} — Fark: {formatMoney(detail.saleComparison.fark, detail.currency)}</p>
              </div>
            )}

            {detail.valueTrend && detail.allValuations.length >= 2 && (
              <div className="mb-3 p-2 rounded bg-light">
                <strong>Değer artış analizi</strong>
                <p className="mb-0 small">İlk–son değerleme farkı: {formatMoney(detail.valueTrend.degerArtisi, detail.currency)} (%{detail.valueTrend.oran.toFixed(1)})</p>
                <p className="mb-0 small text-muted">Toplam {detail.allValuations.length} değerleme kaydı</p>
              </div>
            )}

            <div className="mb-3">
              <strong>Belgeler (PDF)</strong>
              <div className="d-flex align-items-center gap-2 mt-1 mb-2">
                <input type="file" ref={fileInputRef} accept="application/pdf" className="d-none" onChange={handleUpload} />
                <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                  {uploading ? 'Yükleniyor...' : '+ PDF yükle'}
                </Button>
                <span className="small text-muted">Maks 20MB, sadece PDF. Yeni yükleme versiyon olarak eklenir.</span>
              </div>
              {detail.documents.length === 0 ? (
                <p className="text-warning small mb-0">Henüz PDF yüklenmemiş. Raporu yükleyin.</p>
              ) : (
                <Table size="sm">
                  <thead><tr><th>Versiyon</th><th>Dosya adı</th><th>Boyut</th><th>Tarih</th><th></th></tr></thead>
                  <tbody>
                    {detail.documents.map((d) => (
                      <tr key={d.id}>
                        <td>v{d.versionNumber}{d.isActiveVersion && <Badge bg="success" className="ms-1">Aktif</Badge>}</td>
                        <td>{d.originalFileName}</td>
                        <td>{(d.fileSize / 1024).toFixed(1)} KB</td>
                        <td>{new Date(d.uploadedAt).toLocaleString('tr-TR')}</td>
                        <td>
                          <a href={downloadUrl(d.id)} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary">İndir</a>
                        </td>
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
