'use client'

import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import {
  adaParselLabel,
  calcValuationSummaryTotals,
  formatTryAmount,
  sortValuationSummaryRows,
  VALUATION_SUMMARY_SORT_OPTIONS,
  type ValuationSummaryRow,
  type ValuationSummarySort,
} from '@/lib/private-valuation-summary-format'
import { docThumbUrl } from './DocumentFileList'

type Props = {
  show: boolean
  onHide: () => void
  selectedIds: string[]
  customerLabel?: string
}

export default function OzelValuationSummaryModal({ show, onHide, selectedIds, customerLabel }: Props) {
  const [rows, setRows] = useState<ValuationSummaryRow[]>([])
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [sortBy, setSortBy] = useState<ValuationSummarySort>('market_desc')
  const [showUrgent, setShowUrgent] = useState(false)

  useEffect(() => {
    if (!show || selectedIds.length === 0) return
    setLoading(true)
    const params = new URLSearchParams({ ids: selectedIds.join(',') })
    fetch(`/api/ekspertiz/private-valuations/summary?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setRows(Array.isArray(d) ? d : [])
      })
      .catch((e) => {
        toast.error(e instanceof Error ? e.message : 'Özet yüklenemedi')
        setRows([])
      })
      .finally(() => setLoading(false))
  }, [show, selectedIds])

  const displayRows = useMemo(
    () => sortValuationSummaryRows(rows, sortBy, selectedIds),
    [rows, sortBy, selectedIds]
  )

  const totals = useMemo(() => calcValuationSummaryTotals(displayRows), [displayRows])

  const downloadPdf = async () => {
    if (selectedIds.length === 0) return
    setDownloading(true)
    try {
      const res = await fetch('/api/ekspertiz/private-valuations/summary-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: selectedIds,
          customerLabel: customerLabel || undefined,
          sortBy,
          showUrgent,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'PDF oluşturulamadı')
      }
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="([^"]+)"/)
      const filename = match ? decodeURIComponent(match[1]) : 'degerleme-ozeti.pdf'
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Özet PDF indirildi.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'PDF hatası')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Modal show={show} onHide={onHide} size="xl" centered scrollable>
      <Modal.Header closeButton>
        <Modal.Title>Değerleme Özeti ({selectedIds.length})</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {customerLabel && (
          <Alert variant="light" className="py-2 small border mb-3">
            Müşteri: <strong>{customerLabel}</strong>
          </Alert>
        )}

        {!loading && rows.length > 0 && (
          <Row className="g-2 mb-3 align-items-end">
            <Col md={7}>
              <Form.Label className="small mb-1">Sıralama</Form.Label>
              <Form.Select size="sm" value={sortBy} onChange={(e) => setSortBy(e.target.value as ValuationSummarySort)}>
                {VALUATION_SUMMARY_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={5}>
              <Form.Check
                type="switch"
                id="summary-show-urgent"
                className="mb-0"
                label="Acil satış fiyatlarını göster"
                checked={showUrgent}
                onChange={(e) => setShowUrgent(e.target.checked)}
              />
            </Col>
          </Row>
        )}

        {loading && (
          <div className="text-center py-4">
            <Spinner animation="border" size="sm" /> <span className="text-muted ms-2">Özet hazırlanıyor…</span>
          </div>
        )}

        {!loading && displayRows.length > 0 && (
          <div className="table-responsive">
            <Table hover size="sm" className="mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th style={{ width: 88 }}>Kapak</th>
                  <th>Taşınmaz</th>
                  <th>Ada / Parsel</th>
                  <th className="text-end">Piyasa Değeri</th>
                  {showUrgent && <th className="text-end">Acil Satış</th>}
                </tr>
              </thead>
              <tbody>
                {displayRows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.coverPhotoDocumentId ? (
                        <img
                          src={docThumbUrl(r.coverPhotoDocumentId)}
                          alt=""
                          style={{ width: 72, height: 52, objectFit: 'cover', borderRadius: 4, border: '1px solid #dee2e6' }}
                        />
                      ) : (
                        <div
                          className="bg-light text-muted d-flex align-items-center justify-content-center"
                          style={{ width: 72, height: 52, borderRadius: 4, fontSize: 11 }}
                        >
                          —
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="fw-medium">{r.title}</div>
                      {r.unitLabel && <div className="text-muted small">{r.unitLabel}</div>}
                    </td>
                    <td>{adaParselLabel(r.blockNo, r.parcelNo)}</td>
                    <td className="text-end fw-semibold text-primary">{formatTryAmount(r.marketTotal)}</td>
                    {showUrgent && (
                      <td className="text-end fw-semibold text-warning">{formatTryAmount(r.urgentTotal)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot className="table-light">
                <tr>
                  <td colSpan={3} className="text-end fw-bold border-top border-2">
                    Toplam ({displayRows.length} taşınmaz)
                  </td>
                  <td className="text-end fw-bold text-primary border-top border-2">
                    {formatTryAmount(totals.marketTotal)}
                  </td>
                  {showUrgent && (
                    <td className="text-end fw-bold text-warning border-top border-2">
                      {formatTryAmount(totals.urgentTotal)}
                    </td>
                  )}
                </tr>
              </tfoot>
            </Table>
          </div>
        )}

        {!loading && rows.length === 0 && (
          <p className="text-muted text-center mb-0 py-3">Özet gösterilecek rapor bulunamadı.</p>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="light" onClick={onHide} disabled={downloading}>
          Kapat
        </Button>
        <Button variant="primary" onClick={downloadPdf} disabled={loading || downloading || rows.length === 0}>
          {downloading ? (
            <>
              <Spinner size="sm" animation="border" className="me-1" />
              PDF hazırlanıyor…
            </>
          ) : (
            'Özet PDF İndir'
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
