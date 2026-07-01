'use client'

import { memo, useMemo, useState } from 'react'
import { Button, Collapse, Form } from 'react-bootstrap'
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

const DOC_LABEL = Object.fromEntries(DOCUMENT_TYPES.map((t) => [t.value, t.label])) as Record<string, string>

export function docThumbUrl(documentId: string): string {
  return `/api/ekspertiz/private-valuations/documents/${documentId}/download?thumb=1`
}

export function docFullUrl(documentId: string): string {
  return `/api/ekspertiz/private-valuations/documents/${documentId}/download`
}

function isImage(mime: string) {
  return mime.startsWith('image/')
}

type DocRowProps = {
  doc: EditorDocRow
  index: number
  total: number
  onDelete: (id: string) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onCaptionBlur: (id: string, caption: string) => void
}

const DocRow = memo(function DocRow({ doc: d, index, total, onDelete, onMove, onCaptionBlur }: DocRowProps) {
  const type = d.documentType
  const emsalMeta = type === 'EMSAL_PHOTO' ? parseEmsalPhotoCaption(d.caption) : null
  const captionValue =
    type === 'EMSAL_PHOTO' ? (emsalMeta?.userCaption ?? '') : type === 'PHOTO' ? (d.caption ?? '') : ''
  const canReorder = REORDERABLE.has(type)

  return (
    <div className="border rounded p-2 d-flex flex-wrap align-items-center gap-2 bg-white">
      {isImage(d.mimeType) ? (
        <img
          src={docThumbUrl(d.id)}
          alt=""
          className="rounded border flex-shrink-0"
          width={72}
          height={72}
          loading="lazy"
          decoding="async"
          style={{ objectFit: 'cover' }}
        />
      ) : (
        <div
          className="rounded border bg-light d-flex align-items-center justify-content-center text-muted small flex-shrink-0"
          style={{ width: 72, height: 72 }}
        >
          PDF
        </div>
      )}
      <div className="flex-grow-1" style={{ minWidth: 140 }}>
        <div className="small fw-medium text-truncate">{d.originalFileName}</div>
        <div className="text-muted small">{(d.fileSize / 1024).toFixed(1)} KB</div>
        {emsalMeta?.emsalIndex != null && <div className="text-muted small">Emsal {emsalMeta.emsalIndex + 1}</div>}
        {(type === 'PHOTO' || type === 'EMSAL_PHOTO') && (
          <Form.Control
            size="sm"
            className="mt-1"
            placeholder={type === 'PHOTO' ? 'Örn: Cephe, Salon' : 'Fotoğraf açıklaması'}
            defaultValue={captionValue}
            onBlur={(e) => {
              const next = e.target.value.trim()
              if (type === 'EMSAL_PHOTO' && emsalMeta?.emsalIndex != null) {
                const built = next ? `emsal:${emsalMeta.emsalIndex}|${next}` : `emsal:${emsalMeta.emsalIndex}`
                if (built !== (d.caption ?? '')) onCaptionBlur(d.id, built)
              } else if (next !== (d.caption ?? '')) {
                onCaptionBlur(d.id, next)
              }
            }}
          />
        )}
      </div>
      <div className="d-flex gap-1 flex-shrink-0">
        {canReorder && (
          <>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={index === 0}
              onClick={() => onMove(d.id, 'up')}
              title="Yukarı"
              type="button"
            >
              ↑
            </Button>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={index === total - 1}
              onClick={() => onMove(d.id, 'down')}
              title="Aşağı"
              type="button"
            >
              ↓
            </Button>
          </>
        )}
        <a href={docFullUrl(d.id)} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-secondary">
          Aç
        </a>
        <Button size="sm" variant="outline-danger" onClick={() => onDelete(d.id)} type="button">
          Sil
        </Button>
      </div>
    </div>
  )
})

type Props = {
  documents: EditorDocRow[]
  onDelete: (id: string) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onCaptionBlur: (id: string, caption: string) => void
}

function DocumentFileListInner({ documents, onDelete, onMove, onCaptionBlur }: Props) {
  const [openTypes, setOpenTypes] = useState<Record<string, boolean>>({ PHOTO: true, COVER_PHOTO: true })

  const grouped = useMemo(() => {
    const map = documents.reduce<Record<string, EditorDocRow[]>>((acc, doc) => {
      const key = doc.documentType
      if (!acc[key]) acc[key] = []
      acc[key].push(doc)
      return acc
    }, {})
    Object.values(map).forEach((list) => list.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)))
    return map
  }, [documents])

  const entries = useMemo(() => Object.entries(grouped), [grouped])

  if (!documents.length) {
    return <p className="text-muted mb-0">Henüz dosya yüklenmedi.</p>
  }

  const toggleType = (type: string) => {
    setOpenTypes((prev) => ({ ...prev, [type]: !prev[type] }))
  }

  return (
    <div className="d-flex flex-column gap-2">
      {entries.map(([type, docs]) => {
        const label = DOC_LABEL[type] ?? type
        const isOpen = openTypes[type] !== false
        const isPhotoList = type === 'PHOTO' && docs.length > 4

        return (
          <div key={type} className="border rounded overflow-hidden">
            <button
              type="button"
              className="w-100 btn btn-light btn-sm text-start d-flex justify-content-between align-items-center rounded-0 border-0 fw-semibold"
              onClick={() => toggleType(type)}
            >
              <span>
                {label} <span className="text-muted fw-normal">({docs.length})</span>
              </span>
              <span className="text-muted small">{isOpen ? '▲' : '▼'}</span>
            </button>
            <Collapse in={isOpen}>
              <div
                className="p-2 d-flex flex-column gap-2 bg-light-subtle"
                style={isPhotoList ? { maxHeight: 420, overflowY: 'auto', overscrollBehavior: 'contain' } : undefined}
              >
                {docs.map((d, index) => (
                  <DocRow
                    key={d.id}
                    doc={d}
                    index={index}
                    total={docs.length}
                    onDelete={onDelete}
                    onMove={onMove}
                    onCaptionBlur={onCaptionBlur}
                  />
                ))}
              </div>
            </Collapse>
          </div>
        )
      })}
    </div>
  )
}

export const DocumentFileList = memo(DocumentFileListInner)

/** Emsal bölümü altında önizleme grid */
export function EmsalPhotoPreviewGrid({
  documents,
  emsalCount,
}: {
  documents: EditorDocRow[]
  emsalCount: number
}) {
  const photos = useMemo(
    () =>
      documents
        .filter((d) => d.documentType === 'EMSAL_PHOTO')
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [documents]
  )

  if (!photos.length) return null

  return (
    <div className="mt-4">
      <h6>Emsal Fotoğrafları</h6>
      <div className="row g-2">
        {Array.from({ length: Math.max(emsalCount, 1) }, (_, i) => {
          const rowPhotos = photos.filter((p) => parseEmsalPhotoCaption(p.caption).emsalIndex === i)
          if (!rowPhotos.length) return null
          return (
            <div className="col-md-6" key={i}>
              <div className="border rounded p-2">
                <div className="small fw-semibold mb-2">Emsal {i + 1}</div>
                <div className="d-flex flex-wrap gap-2">
                  {rowPhotos.map((p) => (
                    <img
                      key={p.id}
                      src={docThumbUrl(p.id)}
                      alt=""
                      className="rounded border"
                      width={100}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      style={{ objectFit: 'cover' }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
