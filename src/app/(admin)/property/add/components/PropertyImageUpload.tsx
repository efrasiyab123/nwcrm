'use client'

import { Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import Dropzone, { type FileRejection } from 'react-dropzone'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useState } from 'react'
import { toast } from 'react-toastify'
import { resolveMediaUrl } from '@/lib/mediaRef'

type PropertyImageUploadProps = {
  title?: string
  imageUrls: string[] // dosya referansları (örn. db_uuid.jpg / legacy filename)
  onImageUrlsChange: (urls: string[]) => void
  coverPhotoName: string | null
  onCoverSelect: (filename: string | null) => void
  disabled?: boolean
}

function toFilename(url: string): string {
  const value = (url || '').trim()
  if (!value) return ''
  const noQuery = value.split('?')[0].split('#')[0]
  if (noQuery.startsWith('/')) return noQuery.split('/').pop() ?? noQuery
  return noQuery
}

function toDisplayUrl(filename: string): string {
  return resolveMediaUrl(filename) || ''
}

export default function PropertyImageUpload({
  title = 'Fotoğraf Yükle',
  imageUrls,
  onImageUrlsChange,
  coverPhotoName,
  onCoverSelect,
  disabled,
}: PropertyImageUploadProps) {
  const [uploading, setUploading] = useState(false)
  const MAX_UPLOAD_SIZE = 25 * 1024 * 1024 // 25MB
  const [cacheBuster, setCacheBuster] = useState<number>(() => Date.now())

  const handleDrop = async (acceptedFiles: File[]) => {
    if (!acceptedFiles.length || disabled) return
    setUploading(true)
    try {
      const formData = new FormData()
      acceptedFiles.forEach((f) => formData.append('files', f))
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error((data as { error?: string }).error || 'Yükleme başarısız')
        return
      }
      const data = (await res.json()) as { files: { name: string; url: string }[] }
      const names = (data.files || []).map((f) => f.name)
      onImageUrlsChange([...imageUrls, ...names])
      if (!coverPhotoName && names[0]) onCoverSelect(names[0])
      setCacheBuster(Date.now())
      toast.success(`${names.length} resim yüklendi`)
    } catch {
      toast.error('Yükleme sırasında hata oluştu')
    } finally {
      setUploading(false)
    }
  }

  const handleDropRejected = (rejectedFiles: FileRejection[]) => {
    if (!rejectedFiles.length) return
    const first = rejectedFiles[0]
    const firstError = first.errors[0]
    if (firstError?.code === 'file-too-large') {
      toast.error(`"${first.file.name}" çok büyük. Maks 25MB yükleyebilirsiniz (sunucu HEIC ve büyük JPEG dosyalarini sikistirir).`)
      return
    }
    if (firstError?.code === 'file-invalid-type') {
      toast.error(`"${first.file.name}" desteklenmeyen format. JPG, PNG, HEIC (iPhone), WEBP veya GIF yükleyin.`)
      return
    }
    toast.error(`"${first.file.name}" yüklenemedi: ${firstError?.message || 'Bilinmeyen hata'}`)
  }

  const remove = (filename: string) => {
    onImageUrlsChange(imageUrls.filter((u) => toFilename(u) !== toFilename(filename)))
    if (coverPhotoName && toFilename(coverPhotoName) === toFilename(filename)) {
      const rest = imageUrls.filter((u) => toFilename(u) !== toFilename(filename))
      onCoverSelect(rest[0] ?? null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h4">{title}</CardTitle>
      </CardHeader>
      <CardBody>
        {imageUrls.length > 0 && (
          <Row className="g-2 mb-3">
            {imageUrls.map((url) => {
              const name = toFilename(url)
              const displaySrc = `${toDisplayUrl(name)}?v=${cacheBuster}`
              const isCover = coverPhotoName ? toFilename(coverPhotoName) === name : false
              return (
                <Col xs={6} md={4} lg={3} key={name}>
                  <div className="border rounded position-relative overflow-hidden bg-light" style={{ aspectRatio: '4/3' }}>
                    <img
                      src={displaySrc}
                      alt={name}
                      className="img-fluid w-100 h-100 object-fit-cover"
                      style={{ objectFit: 'cover' }}
                    />
                    <div className="position-absolute top-0 start-0 end-0 p-1 d-flex justify-content-between align-items-start">
                      <div className="form-check mb-0">
                        <input
                          className="form-check-input"
                          type="radio"
                          name="cover-photo"
                          checked={isCover}
                          onChange={() => onCoverSelect(name)}
                          disabled={disabled}
                        />
                        <label className="form-check-label text-white text-shadow small">Kapak</label>
                      </div>
                      {!disabled && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => remove(name)}
                          aria-label="Kaldır"
                        >
                          <IconifyIcon icon="solar:trash-bin-2-broken" />
                        </button>
                      )}
                    </div>
                  </div>
                </Col>
              )
            })}
          </Row>
        )}
        {!disabled && (
          <Dropzone
            onDrop={handleDrop}
            onDropRejected={handleDropRejected}
            maxSize={MAX_UPLOAD_SIZE}
            accept={{
              'image/*': ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.jfif', '.avif', '.heic', '.heif'],
            }}
            disabled={uploading}
          >
            {({ getRootProps, getInputProps }) => (
              <div className="dropzone dropzone-custom py-5" {...getRootProps()}>
                <input {...getInputProps()} />
                <IconifyIcon icon="bx:cloud-upload" height={48} width={48} className="mb-4 text-primary" />
                <h3 className="mb-2">
                  {uploading ? 'Yükleniyor...' : 'Resimleri buraya bırakın veya tıklayıp seçin'}
                </h3>
                <span className="text-muted fs-13">
                  (iPhone HEIC ve büyük fotoğraflar sunucuda JPEG olarak kaydedilir. Maks 25MB.)
                </span>
              </div>
            )}
          </Dropzone>
        )}
        <div className="text-muted small mt-2">Listeden kapak fotoğrafını seçebilirsiniz.</div>
      </CardBody>
    </Card>
  )
}
