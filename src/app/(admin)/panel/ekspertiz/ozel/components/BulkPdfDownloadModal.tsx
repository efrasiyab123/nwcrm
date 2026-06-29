'use client'

import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap'
import { toast } from 'react-toastify'

type BulkMode = 'merged' | 'zip'

type Props = {
  show: boolean
  onHide: () => void
  onComplete?: () => void
  requestIds: string[]
  searchQ: string
  customerId: string
  customerLabel: string
}

export default function BulkPdfDownloadModal({
  show,
  onHide,
  onComplete,
  requestIds,
  searchQ,
  customerId,
  customerLabel,
}: Props) {
  const [mode, setMode] = useState<BulkMode>('merged')
  const [downloading, setDownloading] = useState(false)
  const [total, setTotal] = useState(0)
  const [previewLoading, setPreviewLoading] = useState(false)

  const filterSummary = useMemo(() => {
    const parts: string[] = []
    if (customerId) parts.push(`Müşteri: ${customerLabel}`)
    if (searchQ.trim()) parts.push(`Arama: “${searchQ.trim()}”`)
    if (parts.length === 0) parts.push('Tüm görünen raporlar')
    return parts.join(' · ')
  }, [customerId, customerLabel, searchQ])

  useEffect(() => {
    if (!show) return
    setPreviewLoading(true)
    const params = new URLSearchParams()
    if (requestIds.length > 0) params.set('ids', requestIds.join(','))
    fetch(`/api/ekspertiz/private-valuations/bulk-download?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setTotal(d.total ?? requestIds.length)
      })
      .catch(() => setTotal(requestIds.length))
      .finally(() => setPreviewLoading(false))
  }, [show, requestIds])

  const download = async () => {
    if (requestIds.length === 0) {
      toast.warning('Listede indirilecek rapor yok.')
      return
    }

    setDownloading(true)
    try {
      const res = await fetch('/api/ekspertiz/private-valuations/bulk-download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: requestIds,
          mode,
          customerLabel: customerId ? customerLabel : undefined,
          q: searchQ.trim() || undefined,
          customerId: customerId || undefined,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'İndirme başarısız')
      }

      const failed = Number(res.headers.get('X-Bulk-Pdf-Failed') || 0)
      const count = Number(res.headers.get('X-Bulk-Pdf-Count') || 0)

      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="([^"]+)"/)
      const filename = match ? decodeURIComponent(match[1]) : mode === 'zip' ? 'ekspertiz-raporlari.zip' : 'ekspertiz-raporlari.pdf'

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)

      let msg = `${count} rapor sırayla üretildi ve ${mode === 'merged' ? 'birleştirilerek' : 'ZIP olarak'} indirildi.`
      if (failed > 0) msg += ` (${failed} rapor üretilemedi, atlandı)`
      toast.success(msg)
      onComplete?.()
      onHide()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'İndirme hatası')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Modal show={show} onHide={onHide} centered backdrop={downloading ? 'static' : true} keyboard={!downloading}>
      <Modal.Header closeButton={!downloading}>
        <Modal.Title>Toplu PDF İndir</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="text-muted small mb-3">{filterSummary}</p>

        {previewLoading && (
          <div className="text-center py-2">
            <Spinner size="sm" animation="border" /> <span className="text-muted small">Kontrol ediliyor…</span>
          </div>
        )}

        {!previewLoading && total > 0 && (
          <Alert variant="info" className="py-2 small mb-3">
            <strong>{total}</strong> rapor için PDF <strong>sırayla yeniden üretilecek</strong>, ardından indirilecek.
            Güncel form verileri ve fotoğraflar kullanılır.
          </Alert>
        )}

        <Form.Group className="mb-0">
          <Form.Label className="fw-semibold">İndirme şekli</Form.Label>
          <div>
            <Form.Check
              type="radio"
              id="bulk-mode-merged"
              name="bulkMode"
              label="Tek PDF — tüm raporlar bitişik (sırayla birleştirilir)"
              checked={mode === 'merged'}
              onChange={() => setMode('merged')}
              disabled={downloading}
            />
            <Form.Check
              type="radio"
              id="bulk-mode-zip"
              name="bulkMode"
              label="Ayrı ayrı — her rapor kendi dosyası (ZIP arşivi)"
              checked={mode === 'zip'}
              onChange={() => setMode('zip')}
              className="mt-2"
              disabled={downloading}
            />
          </div>
        </Form.Group>

        {downloading && (
          <Alert variant="warning" className="py-2 small mt-3 mb-0">
            PDF’ler sırayla üretiliyor… Rapor sayısına göre bu işlem birkaç dakika sürebilir; lütfen pencereyi kapatmayın.
          </Alert>
        )}

        <p className="text-muted small mt-3 mb-0">
          Müşteri veya isim aramasıyla listeyi daraltıp yalnızca o kayıtları indirebilirsiniz.
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="light" onClick={onHide} disabled={downloading}>
          İptal
        </Button>
        <Button variant="primary" onClick={download} disabled={downloading || previewLoading || total === 0}>
          {downloading ? (
            <>
              <Spinner size="sm" animation="border" className="me-1" />
              Üretiliyor ve hazırlanıyor…
            </>
          ) : mode === 'merged' ? (
            'Üret ve Birleşik İndir'
          ) : (
            'Üret ve ZIP İndir'
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
