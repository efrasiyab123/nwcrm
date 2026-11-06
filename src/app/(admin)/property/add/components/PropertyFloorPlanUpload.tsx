'use client'

import { Card, CardBody, CardHeader, CardTitle } from 'react-bootstrap'
import Dropzone, { type FileRejection } from 'react-dropzone'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useState } from 'react'
import { toast } from 'react-toastify'
import { uploadFilesWithProgress } from '@/lib/uploadWithProgress'
import { resolvePhotoPreview } from '@/lib/mediaRef'

type Props = {
  floorPlan: string | null
  onFloorPlanChange: (ref: string | null) => void
  disabled?: boolean
}

const MAX_SIZE = 25 * 1024 * 1024

/** Kat planı görseli — `extra.floorPlan` alanında saklanır, gösterim belgesinde kullanılır. */
export default function PropertyFloorPlanUpload({ floorPlan, onFloorPlanChange, disabled }: Props) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const preview = resolvePhotoPreview(floorPlan, 1280)

  const handleDrop = async (files: File[]) => {
    const file = files[0]
    if (!file || disabled) return
    setUploading(true)
    setProgress(0)
    try {
      const data = await uploadFilesWithProgress([file], setProgress)
      const name = data.files[0]?.name
      if (!name) throw new Error('Kat planı yüklenemedi')
      onFloorPlanChange(name)
      toast.success('Kat planı yüklendi')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kat planı yüklenirken hata oluştu')
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  const handleRejected = (rejected: FileRejection[]) => {
    const err = rejected[0]?.errors[0]
    if (err?.code === 'file-too-large') toast.error('Kat planı en fazla 25MB olabilir.')
    else toast.error('Kat planı için JPG, PNG veya WEBP görsel yükleyin.')
  }

  return (
    <Card className="mt-3">
      <CardHeader>
        <CardTitle as="h4">Kat Planı</CardTitle>
      </CardHeader>
      <CardBody>
        {preview && (
          <div className="mb-3">
            <img src={preview} alt="Kat planı" className="img-fluid rounded border" style={{ maxHeight: 320, objectFit: 'contain' }} />
            {!disabled && (
              <div>
                <button type="button" className="btn btn-outline-danger btn-sm mt-2" disabled={uploading} onClick={() => onFloorPlanChange(null)}>
                  <IconifyIcon icon="solar:trash-bin-2-broken" className="me-1" />
                  Kat planını kaldır
                </button>
              </div>
            )}
          </div>
        )}
        {uploading && (
          <div className="progress mb-3" style={{ height: 8 }}>
            <div className="progress-bar progress-bar-striped progress-bar-animated" role="progressbar" style={{ width: `${progress}%` }} />
          </div>
        )}
        {!disabled && (
          <Dropzone
            onDrop={handleDrop}
            onDropRejected={handleRejected}
            maxSize={MAX_SIZE}
            maxFiles={1}
            accept={{ 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] }}
            disabled={uploading}>
            {({ getRootProps, getInputProps }) => (
              <div className="dropzone dropzone-custom py-4" {...getRootProps()}>
                <input {...getInputProps()} />
                <IconifyIcon icon="solar:map-broken" height={40} width={40} className="mb-3 text-primary" />
                <h5 className="mb-2">{uploading ? 'Kat planı yükleniyor…' : preview ? 'Yeni kat planı ile değiştir' : 'Kat planını buraya bırakın veya seçin'}</h5>
                <span className="text-muted fs-13">JPG, PNG veya WEBP. Gösterim yorum belgesinde (PDF) kullanılır.</span>
              </div>
            )}
          </Dropzone>
        )}
      </CardBody>
    </Card>
  )
}
