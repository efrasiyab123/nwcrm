'use client'

import { useMemo, useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Form,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  Spinner,
  Table,
} from 'react-bootstrap'
import type { ParsedVcfEntry, VcfImportPreview } from '@/lib/vcard-import'

type ImportResult = {
  created: number
  skippedExisting: number
  skippedInFile: number
  skippedDuplicates: number
  invalid: number
  duplicateDetails: string[]
  errors: string[]
}

type Props = {
  show: boolean
  onHide: () => void
  fileName: string
  contacts: ParsedVcfEntry[]
  preview: VcfImportPreview | null
  previewLoading: boolean
  previewError: string | null
  onConfirm: (skipDuplicates: boolean) => Promise<void>
  importing: boolean
  importResult: ImportResult | null
}

type FilterMode = 'all' | 'new' | 'duplicate' | 'invalid'

const statusLabels: Record<VcfImportPreview['items'][number]['status'], string> = {
  new: 'Yeni',
  duplicate: 'CRM\'de var',
  invalid: 'Geçersiz',
  duplicate_in_file: 'Dosyada tekrar',
}

const statusVariants: Record<VcfImportPreview['items'][number]['status'], string> = {
  new: 'success',
  duplicate: 'warning',
  invalid: 'danger',
  duplicate_in_file: 'secondary',
}

export default function VcfImportModal({
  show,
  onHide,
  fileName,
  contacts,
  preview,
  previewLoading,
  previewError,
  onConfirm,
  importing,
  importResult,
}: Props) {
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const [filter, setFilter] = useState<FilterMode>('all')

  const filteredItems = useMemo(() => {
    if (!preview) return []
    if (filter === 'new') return preview.items.filter((i) => i.status === 'new')
    if (filter === 'duplicate') {
      return preview.items.filter((i) => i.status === 'duplicate' || i.status === 'duplicate_in_file')
    }
    if (filter === 'invalid') return preview.items.filter((i) => i.status === 'invalid')
    return preview.items
  }, [preview, filter])

  const visibleItems = useMemo(() => {
    return showAll ? filteredItems : filteredItems.slice(0, 20)
  }, [filteredItems, showAll])

  const canConfirm = !!preview && preview.newCount > 0 && !previewLoading && !importing

  return (
    <Modal show={show} onHide={onHide} size="lg" centered scrollable>
      <ModalHeader closeButton>
        <ModalTitle>Rehber İçe Aktarma Önizlemesi</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="mb-3">
          <div className="fw-medium">{fileName}</div>
          <div className="small text-muted">{contacts.length} kişi okundu</div>
        </div>

        {previewLoading ? (
          <div className="text-center py-4">
            <Spinner animation="border" size="sm" className="me-2" />
            Telefon numaraları CRM kayıtlarıyla karşılaştırılıyor...
          </div>
        ) : null}

        {previewError ? <Alert variant="danger">{previewError}</Alert> : null}

        {preview && !importResult ? (
          <>
            <Alert variant="info" className="mb-3">
              <div>
                <strong>{preview.newCount}</strong> yeni kişi eklenecek.
              </div>
              {preview.duplicates > 0 ? (
                <div className="mt-1">
                  <strong>{preview.duplicates}</strong> kişi atlanacak — telefon numarası CRM&apos;de
                  zaten kayıtlı.
                </div>
              ) : null}
              {preview.duplicateInFile > 0 ? (
                <div className="mt-1">
                  <strong>{preview.duplicateInFile}</strong> kişi atlanacak — dosyada aynı numara
                  tekrar ediyor.
                </div>
              ) : null}
              {preview.invalid > 0 ? (
                <div className="mt-1">
                  <strong>{preview.invalid}</strong> geçersiz kayıt eklenmeyecek.
                </div>
              ) : null}
            </Alert>

            <Form.Check
              type="checkbox"
              id="skip-duplicates"
              className="mb-3"
              label="Aynı telefon numarası olanları atla (önerilir)"
              checked={skipDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
            />

            <div className="d-flex flex-wrap gap-2 mb-2">
              <Button
                size="sm"
                variant={filter === 'all' ? 'primary' : 'outline-primary'}
                onClick={() => setFilter('all')}
              >
                Tümü ({preview.items.length})
              </Button>
              <Button
                size="sm"
                variant={filter === 'new' ? 'success' : 'outline-success'}
                onClick={() => setFilter('new')}
              >
                Yeni ({preview.newCount})
              </Button>
              <Button
                size="sm"
                variant={filter === 'duplicate' ? 'warning' : 'outline-warning'}
                onClick={() => setFilter('duplicate')}
              >
                Atlanacak ({preview.duplicates + preview.duplicateInFile})
              </Button>
              {preview.invalid > 0 ? (
                <Button
                  size="sm"
                  variant={filter === 'invalid' ? 'danger' : 'outline-danger'}
                  onClick={() => setFilter('invalid')}
                >
                  Geçersiz ({preview.invalid})
                </Button>
              ) : null}
            </div>

            <div className="table-responsive" style={{ maxHeight: 360 }}>
              <Table size="sm" hover className="mb-0">
                <thead className="table-light sticky-top">
                  <tr>
                    <th>Rehberdeki isim</th>
                    <th>Telefon</th>
                    <th>CRM eşleşmesi</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center text-muted py-3">
                        Bu filtrede kayıt yok
                      </td>
                    </tr>
                  ) : (
                    visibleItems.map((item, idx) => (
                      <tr key={`${item.index}-${idx}`}>
                        <td>{item.adSoyad}</td>
                        <td>{item.telefon}</td>
                        <td className="small">
                          {item.matchedCustomer ? (
                            <>
                              <span className="text-dark">{item.matchedCustomer.adSoyad}</span>
                              <div className="text-muted">{item.matchedCustomer.telefon}</div>
                            </>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td>
                          <Badge
                            bg={`${statusVariants[item.status]}-subtle`}
                            text={statusVariants[item.status]}
                          >
                            {statusLabels[item.status]}
                          </Badge>
                          {item.reason ? <div className="small text-muted mt-1">{item.reason}</div> : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </div>

            {filteredItems.length > 20 ? (
              <Button variant="link" className="px-0 mt-2" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Daha az göster' : `Tümünü göster (${filteredItems.length})`}
              </Button>
            ) : null}
          </>
        ) : null}

        {importResult ? (
          <>
            <Alert variant={importResult.created > 0 ? 'success' : 'warning'}>
              <div>
                <strong>{importResult.created}</strong> kişi başarıyla eklendi.
              </div>
              {importResult.skippedExisting > 0 ? (
                <div className="mt-1">
                  <strong>{importResult.skippedExisting}</strong> kişi eklenmedi — telefon numarası
                  CRM&apos;de zaten kayıtlı.
                </div>
              ) : null}
              {importResult.skippedInFile > 0 ? (
                <div className="mt-1">
                  <strong>{importResult.skippedInFile}</strong> kişi eklenmedi — dosyada aynı numara
                  tekrar ediyor.
                </div>
              ) : null}
              {importResult.invalid > 0 ? (
                <div className="mt-1">
                  <strong>{importResult.invalid}</strong> geçersiz kayıt işlenmedi.
                </div>
              ) : null}
              {importResult.errors.length > 0 ? (
                <ul className="mb-0 mt-2 small">
                  {importResult.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              ) : null}
            </Alert>

            {importResult.duplicateDetails.length > 0 ? (
              <div>
                <div className="fw-medium mb-2">Numara eşleşmesi nedeniyle eklenmeyenler</div>
                <div
                  className="small text-muted border rounded p-2"
                  style={{ maxHeight: 220, overflowY: 'auto' }}
                >
                  <ul className="mb-0 ps-3">
                    {importResult.duplicateDetails.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  {importResult.skippedExisting > importResult.duplicateDetails.length ? (
                    <div className="mt-2 text-muted">
                      +{importResult.skippedExisting - importResult.duplicateDetails.length} kayıt daha
                      (liste kısaltıldı)
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </ModalBody>
      <ModalFooter>
        <Button variant="light" onClick={onHide} disabled={importing}>
          {importResult ? 'Kapat' : 'Vazgeç'}
        </Button>
        {!importResult ? (
          <Button variant="primary" disabled={!canConfirm} onClick={() => onConfirm(skipDuplicates)}>
            {importing ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Aktarılıyor...
              </>
            ) : (
              `${preview?.newCount ?? 0} yeni kişiyi onayla ve aktar`
            )}
          </Button>
        ) : null}
      </ModalFooter>
    </Modal>
  )
}
