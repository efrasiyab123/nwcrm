'use client'

import { useState } from 'react'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { uploadFilesWithProgress } from '@/lib/uploadWithProgress'

export type PropertyDocumentItem = { title: string; url: string }

const DOCUMENT_TYPES = ['Tapu Senedi', 'Kimlik Fotokopisi', 'Yetki Belgesi', 'İmar / Plan', 'Eksper Raporu', 'Enerji Kimlik Belgesi', 'Diğer']

/** Uploads listing documents as encrypted, access-restricted files and keeps them with the listing. */
export default function PropertyDocumentsUpload({
  documents,
  onChange,
  onUploadingChange,
}: {
  documents: PropertyDocumentItem[]
  onChange: (next: PropertyDocumentItem[]) => void
  onUploadingChange?: (uploading: boolean) => void
}) {
  const [kind, setKind] = useState(DOCUMENT_TYPES[0])
  const [progress, setProgress] = useState<number | null>(null)

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setProgress(0)
    onUploadingChange?.(true)
    try {
      const added: PropertyDocumentItem[] = []
      for (const file of Array.from(files)) {
        const result = await uploadFilesWithProgress([file], setProgress, { privateDocument: true })
        for (const f of result.files) added.push({ title: files.length > 1 ? `${kind} — ${file.name}` : kind, url: f.url })
      }
      onChange([...documents, ...added])
      toast.success('Belge yüklendi. İlanı kaydedince ilana eklenir.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Belge yüklenemedi')
    } finally {
      setProgress(null)
      onUploadingChange?.(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as={'h4'}>Resmi Belgeler</CardTitle>
      </CardHeader>
      <CardBody>
        <div className="alert alert-warning mb-3">Belgeler şifreli saklanır. Yalnızca yükleyen kişi, ilanın danışmanı ve ilanın ofisindeki yöneticiler açabilir; web sitesinde ve başka ofislerde görünmez.</div>
        <Row className="g-2 align-items-end">
          <Col lg={3} md={5}>
            <label className="form-label" htmlFor="belge-turu">
              Belge türü
            </label>
            <select id="belge-turu" className="form-select" value={kind} onChange={(e) => setKind(e.target.value)}>
              {DOCUMENT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Col>
          <Col lg={5} md={7}>
            <label className="form-label" htmlFor="belge-dosya">
              Dosya (PDF, görsel, Word, Excel — en fazla 25 MB)
            </label>
            <input
              id="belge-dosya"
              type="file"
              multiple
              className="form-control"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx"
              disabled={progress !== null}
              onChange={(e) => {
                void upload(e.target.files)
                e.target.value = ''
              }}
            />
          </Col>
          {progress !== null && <Col lg={4}>Yükleniyor… %{progress}</Col>}
        </Row>
        {documents.length > 0 && (
          <div className="d-flex flex-column gap-2 mt-3">
            {documents.map((doc, i) => (
              <div key={`${doc.url}-${i}`} className="d-flex align-items-center justify-content-between border rounded p-2">
                <span className="fw-medium">{doc.title}</span>
                <span className="d-flex gap-2">
                  <a href={doc.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary">
                    Görüntüle
                  </a>
                  <Button type="button" size="sm" variant="outline-danger" onClick={() => onChange(documents.filter((_, n) => n !== i))}>
                    Kaldır
                  </Button>
                </span>
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  )
}
