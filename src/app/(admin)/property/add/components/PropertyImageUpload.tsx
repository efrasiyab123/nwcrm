'use client'

import { Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import Dropzone, { type FileRejection } from 'react-dropzone'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useState } from 'react'
import { toast } from 'react-toastify'
import { resolvePhotoPreview } from '@/lib/mediaRef'
import { uploadPhotoSequence } from '@/lib/uploadWithProgress'

type PropertyImageUploadProps = {
  title?: string
  imageUrls: string[] // dosya referansları (örn. db_uuid.jpg / legacy filename)
  onImageUrlsChange: (urls: string[]) => void
  coverPhotoName: string | null
  onCoverSelect: (filename: string | null) => void
  disabled?: boolean
  onUploadingChange?: (busy: boolean) => void
}

function toFilename(url: string): string {
  const value = (url || '').trim()
  if (!value) return ''
  const noQuery = value.split('?')[0].split('#')[0]
  if (noQuery.startsWith('/')) return noQuery.split('/').pop() ?? noQuery
  return noQuery
}

function toDisplayUrl(filename: string): string {
  return resolvePhotoPreview(filename) || ''
}

export default function PropertyImageUpload({
  title = 'Fotoğraf Yükle',
  imageUrls,
  onImageUrlsChange,
  coverPhotoName,
  onCoverSelect,
  disabled,
  onUploadingChange,
}: PropertyImageUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentFile, setCurrentFile] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [dragged, setDragged] = useState<number | null>(null)
  const move = (from: number, to: number) => {
    if (disabled || uploading || to < 0 || to >= imageUrls.length || from === to) return
    const next = [...imageUrls]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onImageUrlsChange(next)
  }
  const MAX_UPLOAD_SIZE = 25 * 1024 * 1024 // 25MB

  const handleDrop = async (acceptedFiles: File[]) => {
    if (!acceptedFiles.length || disabled || uploading) return
    setUploading(true)
    onUploadingChange?.(true)
    setUploadError('')
    setProgress(0)
    const names: string[] = []
    try {
      await uploadPhotoSequence(
        acceptedFiles,
        (percent, index) => {
          setProgress(Math.round(((index + percent / 100) / acceptedFiles.length) * 100))
          setCurrentFile(`${index + 1}/${acceptedFiles.length} · ${acceptedFiles[index].name}${percent === 100 ? ' · Sunucuda işleniyor…' : ''}`)
        },
        (file) => {
          names.push(file.name)
          onImageUrlsChange([...imageUrls, ...names])
          if (!coverPhotoName && names.length === 1) onCoverSelect(names[0])
        },
      )
      if (!names.length) {
        toast.error('Yükleme başarısız')
        return
      }
      toast.success(`${names.length} resim yüklendi`)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Yükleme sırasında hata oluştu'
      setUploadError(message)
      toast.error(message)
    } finally {
      setUploading(false)
      onUploadingChange?.(false)
      setProgress(0)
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
        {uploadError && (
          <div className="alert alert-danger" role="alert">
            {uploadError}
          </div>
        )}
        {imageUrls.length > 0 && (
          <Row className="g-2 mb-3">
            {imageUrls.map((url, index) => {
              const name = toFilename(url)
              const displaySrc = toDisplayUrl(name)
              const isCover = coverPhotoName ? toFilename(coverPhotoName) === name : false
              return (
                <Col
                  xs={6}
                  md={4}
                  lg={3}
                  key={name}
                  draggable={!disabled && !uploading}
                  onDragStart={(e) => {
                    setDragged(index)
                    e.dataTransfer.setData('text/plain', String(index))
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDragEnd={() => setDragged(null)}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (dragged !== null) move(dragged, index)
                    setDragged(null)
                  }}>
                  <div className="border rounded position-relative overflow-hidden bg-light" style={{ aspectRatio: '4/3' }}>
                    <img
                      loading="lazy"
                      decoding="async"
                      src={displaySrc}
                      alt={name}
                      className="img-fluid w-100 h-100 object-fit-cover"
                      style={{ objectFit: 'cover' }}
                      draggable={false}
                    />
                    <div className="position-absolute top-0 start-0 end-0 p-1 d-flex justify-content-between align-items-start">
                      <div className="form-check mb-0">
                        <input
                          className="form-check-input"
                          type="radio"
                          name="cover-photo"
                          checked={isCover}
                          onChange={() => onCoverSelect(name)}
                          disabled={disabled || uploading}
                          aria-label={`${index + 1}. fotoğrafı kapak yap`}
                        />
                        <label className="form-check-label text-white text-shadow small">Kapak</label>
                      </div>
                      {!disabled && (
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(name)} disabled={uploading} aria-label="Kaldır">
                          <IconifyIcon icon="solar:trash-bin-2-broken" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="d-flex align-items-center justify-content-between gap-1 mt-1">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      disabled={disabled || uploading || index === 0}
                      onClick={() => move(index, index - 1)}
                      aria-label={`${index + 1}. fotoğrafı öne taşı`}>
                      ←
                    </button>
                    <span className="small">{index + 1}. fotoğraf</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      disabled={disabled || uploading || index === imageUrls.length - 1}
                      onClick={() => move(index, index + 1)}
                      aria-label={`${index + 1}. fotoğrafı arkaya taşı`}>
                      →
                    </button>
                  </div>
                </Col>
              )
            })}
          </Row>
        )}
        {uploading && (
          <div className="mb-3">
            <div className="d-flex justify-content-between small text-muted mb-1">
              <span>{currentFile}</span>
              <span>{progress}%</span>
            </div>
            <div className="progress" style={{ height: 8 }}>
              <div
                className="progress-bar progress-bar-striped progress-bar-animated bg-primary"
                role="progressbar"
                style={{ width: `${progress}%` }}
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
        )}
        {!disabled && (
          <Dropzone
            onDrop={handleDrop}
            onDropRejected={handleDropRejected}
            maxSize={MAX_UPLOAD_SIZE}
            accept={{
              'image/*': ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.jfif', '.avif', '.heic', '.heif'],
            }}
            disabled={uploading}>
            {({ getRootProps, getInputProps }) => (
              <div className="dropzone dropzone-custom py-5" {...getRootProps()}>
                <input {...getInputProps()} />
                <IconifyIcon icon="bx:cloud-upload" height={48} width={48} className="mb-4 text-primary" />
                <h3 className="mb-2">{uploading ? 'Yükleniyor...' : 'Resimleri buraya bırakın veya tıklayıp seçin'}</h3>
                <span className="text-muted fs-13">(iPhone HEIC ve büyük fotoğraflar sunucuda JPEG olarak kaydedilir. Maks 25MB.)</span>
              </div>
            )}
          </Dropzone>
        )}
        <div className="text-muted small mt-2">
          Sıralamak için fotoğrafları sürükleyin veya okları kullanın. Kapak seçimi ayrıca korunur. İlanı kaydettiğinizde sıra da kaydedilir.
        </div>
      </CardBody>
    </Card>
  )
}
