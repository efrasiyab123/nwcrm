'use client'

import { useState, useEffect, useRef } from 'react'
import { Modal, Button, Table, Badge, Form } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  DOCS_PENDING: 'Evrak bekleniyor',
  APPOINTMENT_SET: 'Randevu alındı',
  UNDER_REVIEW: 'Kontrol aşaması',
  READY_FOR_TRANSFER: 'İşleme hazır',
  TRANSFER_COMPLETED: 'Tapu tamamlandı',
  CANCELLED: 'İptal',
}
const TYPE_LABELS: Record<string, string> = { ALIS: 'Alış', SATIS: 'Satış', DEVIR: 'Devir' }
const DOC_TYPE_LABELS: Record<string, string> = {
  TAPU_SENEDI: 'Tapu senedi / devir belgesi',
  RANDEVU: 'Randevu belgesi',
  DEKONT: 'Dekont / ödeme belgesi',
  KIMLIK_VEKALET: 'Kimlik / vekalet',
  DIGER: 'Diğer',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Doc = { id: string; docType: string; originalFileName: string; fileSize: number; versionNumber: number; isActiveVersion: boolean; uploadedAt: string }
type Detail = {
  id: string
  propertyId: string
  transactionType: string
  status: string
  islemTarihi: string
  randevuTarihi: string | null
  tapuIl: string | null
  tapuIlce: string | null
  tapuMudurluk: string | null
  notes: string | null
  islemBedeli: number | null
  currency: string
  krediDurumu: string | null
  krediTutari: number | null
  property: { id: string; title: string; address: string | null }
  malikCari: { id: string; name: string } | null
  malikCustomer: { id: string; adSoyad: string; firmaAdi: string | null } | null
  musteriCari: { id: string; name: string } | null
  musteriCustomer: { id: string; adSoyad: string; firmaAdi: string | null } | null
  vekilCari: { id: string; name: string } | null
  bank: { id: string; bankName: string } | null
  documents: Doc[]
}

function malikDetailLabel(d: Detail): string {
  if (d.malikCustomer) return [d.malikCustomer.firmaAdi, d.malikCustomer.adSoyad].filter(Boolean).join(' / ') || d.malikCustomer.adSoyad
  if (d.malikCari?.name) return d.malikCari.name
  return '—'
}
function musteriDetailLabel(d: Detail): string {
  if (d.musteriCustomer) return [d.musteriCustomer.firmaAdi, d.musteriCustomer.adSoyad].filter(Boolean).join(' / ') || d.musteriCustomer.adSoyad
  if (d.musteriCari?.name) return d.musteriCari.name
  return '—'
}

type Props = { transactionId: string; onClose: () => void; onRefresh: () => void }

export default function TapuDetayModal({ transactionId, onClose, onRefresh }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadDocType, setUploadDocType] = useState('TAPU_SENEDI')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadDetail = () => {
    setLoading(true)
    fetch(`/api/tapu/transactions/${transactionId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setDetail(d)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDetail() }, [transactionId])

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') { toast.error('Sadece PDF.'); return }
    if (file.size > 20 * 1024 * 1024) { toast.error('Max 20MB.'); return }
    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('docType', uploadDocType)
    fetch(`/api/tapu/transactions/${transactionId}/documents`, { method: 'POST', body: formData })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('PDF yüklendi.')
        loadDetail()
        onRefresh()
      })
      .catch((err) => toast.error(err.message))
      .finally(() => { setUploading(false); e.target.value = '' })
  }

  return (
    <Modal show onHide={onClose} size="lg" scrollable>
      <Modal.Header closeButton>
        <Modal.Title>Tapu işlem detayı</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading && <p className="text-muted">Yükleniyor...</p>}
        {!loading && !detail && <p className="text-muted">Kayıt bulunamadı.</p>}
        {!loading && detail && (
          <>
            <div className="mb-3">
              <strong>{detail.property?.title}</strong>
              <Badge className="ms-2" bg={detail.status === 'TRANSFER_COMPLETED' ? 'success' : detail.status === 'CANCELLED' ? 'danger' : 'secondary'}>
                {STATUS_LABELS[detail.status] ?? detail.status}
              </Badge>
              <Badge className="ms-1" bg="info">{TYPE_LABELS[detail.transactionType] ?? detail.transactionType}</Badge>
            </div>

            <Table size="sm" className="mb-3">
              <tbody>
                <tr><td className="text-muted">Malik (satıcı)</td><td>{malikDetailLabel(detail)}</td></tr>
                <tr><td className="text-muted">Müşteri (alıcı)</td><td>{musteriDetailLabel(detail)}</td></tr>
                {detail.vekilCari && <tr><td className="text-muted">Vekil</td><td>{detail.vekilCari.name}</td></tr>}
                <tr><td className="text-muted">İşlem tarihi</td><td>{new Date(detail.islemTarihi).toLocaleDateString('tr-TR')}</td></tr>
                {detail.randevuTarihi && <tr><td className="text-muted">Randevu tarihi</td><td>{new Date(detail.randevuTarihi).toLocaleDateString('tr-TR')}</td></tr>}
                {(detail.tapuIl || detail.tapuMudurluk) && (
                  <tr><td className="text-muted">Tapu</td><td>{[detail.tapuIl, detail.tapuIlce, detail.tapuMudurluk].filter(Boolean).join(' / ')}</td></tr>
                )}
                {detail.bank && <tr><td className="text-muted">Banka</td><td>{detail.bank.bankName} {detail.krediDurumu && `(${detail.krediDurumu})`}</td></tr>}
                {detail.islemBedeli != null && <tr><td className="text-muted">İşlem bedeli</td><td>{formatMoney(detail.islemBedeli, detail.currency)}</td></tr>}
                {detail.notes && <tr><td className="text-muted">Notlar</td><td>{detail.notes}</td></tr>}
              </tbody>
            </Table>

            <h6 className="text-muted border-bottom pb-1 mb-2">Belgeler (PDF)</h6>
            <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
              <Form.Select size="sm" value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)} style={{ width: 'auto' }}>
                {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
              <input type="file" accept="application/pdf" ref={fileInputRef} className="d-none" onChange={handleUpload} />
              <Button size="sm" variant="outline-primary" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                {uploading ? 'Yükleniyor...' : 'PDF Yükle'}
              </Button>
            </div>
            {detail.documents?.length > 0 ? (
              <Table size="sm">
                <thead><tr><th>Tür</th><th>Dosya</th><th>Versiyon</th><th></th></tr></thead>
                <tbody>
                  {detail.documents.map((doc) => (
                    <tr key={doc.id}>
                      <td>{DOC_TYPE_LABELS[doc.docType] ?? doc.docType}</td>
                      <td>{doc.originalFileName}</td>
                      <td>v{doc.versionNumber}{doc.isActiveVersion && ' (aktif)'}</td>
                      <td>
                        <a href={`/api/tapu/documents/${doc.id}/download`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary">İndir</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-muted small">Henüz belge yok. Yukarıdan tür seçip PDF yükleyin.</p>
            )}
          </>
        )}
      </Modal.Body>
    </Modal>
  )
}
