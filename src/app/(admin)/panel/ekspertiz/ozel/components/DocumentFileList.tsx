'use client'

import { Button, Col, Form, Row } from 'react-bootstrap'
import { DOCUMENT_TYPES } from '@/lib/spk-valuation-report'
import { parseEmsalPhotoCaption } from '@/lib/emsal-document'

export type EditorDocRow = {
  id: string
  originalFileName: string
  fileSize: number
  documentType: string
  caption: string | null
  uploadedAt: string
  mimeType: string
  sortOrder: number
}

const REORDERABLE = new Set(['PHOTO', 'EMSAL_PHOTO', 'INSPECTION_SELFIE', 'COVER_PHOTO'])

type Props = {
  documents: EditorDocRow[]
  onDelete: (id: string) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onCaptionBlur: (id: string, caption: string) => void
}

function docLabel(type: string) {
  return DOCUMENT_TYPES.find((t) => t.value === type)?.label ?? type
}

function isImage(mime: string) {
  return mime.startsWith('image/')
}

export function DocumentFileList({ documents, onDelete, onMove, onCaptionBlur }: Props) {
  if (!documents.length) {
    return <p className="text-muted mb-0">Henüz dosya yüklenmedi.</p>
  }

  const grouped = documents.reduce<Record<string, EditorDocRow[]>>((acc, doc) => {
    const key = doc.documentType
    if (!acc[key]) acc[key] = []
    acc[key].push(doc)
    return acc
  }, {})

  Object.values(grouped).forEach((list) => list.sort((a, b) => a.sortOrder - b.sortOrder))

  return (
    <div className="d-flex flex-column gap-3">
      {Object.entries(grouped).map(([type, docs]) => (
        <div key={type}>
          <h6 className="mb-2">{docLabel(type)}</h6>
          <div className="d-flex flex-column gap-2">
            {docs.map((d, index) => {
              const emsalMeta = type === 'EMSAL_PHOTO' ? parseEmsalPhotoCaption(d.caption) : null
              const captionValue =
                type === 'EMSAL_PHOTO'
                  ? emsalMeta?.userCaption ?? ''
                  : type === 'PHOTO'
                    ? d.caption ?? ''
                    : ''
              const canReorder = REORDERABLE.has(type)

              return (
                <div key={d.id} className="border rounded p-2 d-flex flex-wrap align-items-center gap-2">
                  {isImage(d.mimeType) ? (
                    <img
                      src={`/api/ekspertiz/private-valuations/documents/${d.id}/download`}
                      alt=""
                      className="rounded border"
                      style={{ width: 72, height: 72, objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      className="rounded border bg-light d-flex align-items-center justify-content-center text-muted small"
                      style={{ width: 72, height: 72 }}
                    >
                      PDF
                    </div>
                  )}
                  <div className="flex-grow-1" style={{ minWidth: 160 }}>
                    <div className="small fw-medium text-truncate">{d.originalFileName}</div>
                    <div className="text-muted small">{(d.fileSize / 1024).toFixed(1)} KB</div>
                    {emsalMeta?.emsalIndex != null && (
                      <div className="text-muted small">Emsal {emsalMeta.emsalIndex + 1}</div>
                    )}
                    {(type === 'PHOTO' || type === 'EMSAL_PHOTO') && (
                      <Form.Control
                        size="sm"
                        className="mt-1"
                        placeholder={type === 'PHOTO' ? 'Örn: Cephe, Salon' : 'Fotoğraf açıklaması'}
                        defaultValue={captionValue}
                        onBlur={(e) => {
                          const next = e.target.value.trim()
                          if (type === 'EMSAL_PHOTO' && emsalMeta?.emsalIndex != null) {
                            const built = next
                              ? `emsal:${emsalMeta.emsalIndex}|${next}`
                              : `emsal:${emsalMeta.emsalIndex}`
                            if (built !== (d.caption ?? '')) onCaptionBlur(d.id, built)
                          } else if (next !== (d.caption ?? '')) {
                            onCaptionBlur(d.id, next)
                          }
                        }}
                      />
                    )}
                  </div>
                  <div className="d-flex gap-1">
                    {canReorder && (
                      <>
                        <Button size="sm" variant="outline-secondary" disabled={index === 0} onClick={() => onMove(d.id, 'up')} title="Yukarı">
                          ↑
                        </Button>
                        <Button size="sm" variant="outline-secondary" disabled={index === docs.length - 1} onClick={() => onMove(d.id, 'down')} title="Aşağı">
                          ↓
                        </Button>
                      </>
                    )}
                    <a
                      href={`/api/ekspertiz/private-valuations/documents/${d.id}/download`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm btn-outline-secondary"
                    >
                      Aç
                    </a>
                    <Button size="sm" variant="outline-danger" onClick={() => onDelete(d.id)}>
                      Sil
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Emsal bölümü altında önizleme grid */
export function EmsalPhotoPreviewGrid({
  documents,
  emsalCount,
}: {
  documents: EditorDocRow[]
  emsalCount: number
}) {
  const photos = documents
    .filter((d) => d.documentType === 'EMSAL_PHOTO')
    .sort((a, b) => a.sortOrder - b.sortOrder)

  if (!photos.length) return null

  return (
    <div className="mt-4">
      <h6>Emsal Fotoğrafları</h6>
      <Row className="g-2">
        {Array.from({ length: Math.max(emsalCount, 1) }, (_, i) => {
          const rowPhotos = photos.filter((p) => parseEmsalPhotoCaption(p.caption).emsalIndex === i)
          if (!rowPhotos.length) return null
          return (
            <Col md={6} key={i}>
              <div className="border rounded p-2">
                <div className="small fw-semibold mb-2">Emsal {i + 1}</div>
                <div className="d-flex flex-wrap gap-2">
                  {rowPhotos.map((p) => (
                    <img
                      key={p.id}
                      src={`/api/ekspertiz/private-valuations/documents/${p.id}/download`}
                      alt=""
                      className="rounded border"
                      style={{ width: 100, height: 80, objectFit: 'cover' }}
                    />
                  ))}
                </div>
              </div>
            </Col>
          )
        })}
      </Row>
    </div>
  )
}
