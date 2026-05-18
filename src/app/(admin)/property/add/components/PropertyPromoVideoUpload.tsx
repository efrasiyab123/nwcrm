'use client'

import { Card, CardBody, CardHeader, CardTitle } from 'react-bootstrap'
import Dropzone, { type FileRejection } from 'react-dropzone'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useState } from 'react'
import { toast } from 'react-toastify'
import { resolveMediaUrl } from '@/lib/mediaRef'
import { uploadFilesWithProgress } from '@/lib/uploadWithProgress'

type Props = {
  promoVideo: string | null
  onPromoVideoChange: (ref: string | null) => void
  disabled?: boolean
}

const MAX_VIDEO_SIZE = 500 * 1024 * 1024

function toFilename(ref: string): string {
  const value = (ref || '').trim()
  if (!value) return ''
  const noQuery = value.split('?')[0].split('#')[0]
  if (noQuery.startsWith('/')) return noQuery.split('/').pop() ?? noQuery
  return noQuery
}

export default function PropertyPromoVideoUpload({ promoVideo, onPromoVideoChange, disabled }: Props) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const displayUrl = promoVideo ? resolveMediaUrl(toFilename(promoVideo)) : null

  const handleDrop = async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file || disabled) return
    setUploading(true)
    setProgress(0)
    try {
      const data = await uploadFilesWithProgress([file], setProgress)
      const name = data.files[0]?.name
      if (!name) {
        toast.error('Video yüklenemedi')
        return
      }
      onPromoVideoChange(name)
      toast.success('Tanıtım videosu yüklendi')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Video yüklenirken hata oluştu')
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  const handleDropRejected = (rejectedFiles: FileRejection[]) => {
    if (!rejectedFiles.length) return
    const first = rejectedFiles[0]
    const err = first.errors[0]
    if (err?.code === 'file-too-large') {
      toast.error(`"${first.file.name}" çok büyük. Tanıtım videosu için en fazla 500MB.`)
      return
    }
    if (err?.code === 'file-invalid-type') {
      toast.error('MP4, WebM veya MOV formatında video yükleyin.')
      return
    }
    toast.error(`"${first.file.name}" yüklenemedi.`)
  }

  return (
    <Card className="mt-3">
      <CardHeader>
        <CardTitle as="h4">Tanıtım Videosu</CardTitle>
      </CardHeader>
      <CardBody>
        {displayUrl ? (
          <div className="mb-3">
            <video
              src={displayUrl}
              controls
              playsInline
              className="w-100 rounded border bg-dark"
              style={{ maxHeight: 320 }}
            />
            {!disabled && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm mt-2"
                onClick={() => onPromoVideoChange(null)}
              >
                <IconifyIcon icon="solar:trash-bin-2-broken" className="me-1" />
                Videoyu kaldır
              </button>
            )}
          </div>
        ) : null}

        {uploading && (
          <div className="mb-3">
            <div className="d-flex justify-content-between small text-muted mb-1">
              <span>Yükleniyor…</span>
              <span>{progress}%</span>
            </div>
            <div className="progress" style={{ height: 8 }}>
              <div
                className="progress-bar progress-bar-striped progress-bar-animated"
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
            maxSize={MAX_VIDEO_SIZE}
            maxFiles={1}
            accept={{
              'video/mp4': ['.mp4', '.m4v'],
              'video/webm': ['.webm'],
              'video/quicktime': ['.mov'],
            }}
            disabled={uploading}
          >
            {({ getRootProps, getInputProps }) => (
              <div className="dropzone dropzone-custom py-4" {...getRootProps()}>
                <input {...getInputProps()} />
                <IconifyIcon icon="solar:videocamera-record-broken" height={40} width={40} className="mb-3 text-primary" />
                <h5 className="mb-2">
                  {uploading ? 'Video yükleniyor…' : 'Tanıtım videosunu buraya bırakın veya seçin'}
                </h5>
                <span className="text-muted fs-13">
                  MP4, WebM veya MOV — en fazla 500MB. Web sitesinde fotoğraflar arasında gösterilir.
                </span>
              </div>
            )}
          </Dropzone>
        )}
      </CardBody>
    </Card>
  )
}
