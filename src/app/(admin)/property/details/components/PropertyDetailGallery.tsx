'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Modal } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import placeholder from '@/assets/images/properties/p-1.jpg'
import { canonicalMediaKey, isManagedMediaUrl, resolveMediaUrl } from '@/lib/mediaRef'

function toSrc(url: string | null): string | null {
  return resolveMediaUrl(url)
}

type Props = {
  mainimage: string | null
  images: { id: string; url: string }[]
  /** Kalıcı yedek: API `extra.imageUrls` içine de yazar; ilişki eksik/uyumsuz olduğunda galeri buradan tamamlanır. */
  extraImageRefs?: string[]
  alt: string
}

function mediaKey(ref: string | null | undefined): string | null {
  if (!ref) return null
  const t = ref.trim()
  if (!t) return null
  return canonicalMediaKey(t) ?? t
}

/**
 * İlişkideki her satırı ayrı tut (agresif canonical tekil yapma yok); yalnızca kapakla aynı dosyayı
 * tekrar göstermeyi engelle. extra.* listesi ile çakışanları tekil tut.
 */
function mergeGalleryRefs(mainimage: string | null, images: { url: string }[], extraRefs: string[] | undefined): string[] {
  const mainK = mediaKey(mainimage)
  const out: string[] = []
  if (mainimage?.trim()) out.push(mainimage.trim())
  for (const i of images) {
    const u = (i.url ?? '').trim()
    if (!u) continue
    const k = mediaKey(u)
    if (mainK && k && k === mainK) continue
    out.push(u)
  }
  const seenKeys = new Set(out.map((u) => mediaKey(u) ?? u))
  for (const raw of extraRefs || []) {
    const t = typeof raw === 'string' ? raw.trim() : ''
    if (!t) continue
    const k = mediaKey(t)
    if (mainK && k && k === mainK) continue
    if (k && seenKeys.has(k)) continue
    if (k) seenKeys.add(k)
    out.push(t)
  }
  return out
}

export default function PropertyDetailGallery({ mainimage, images, extraImageRefs, alt }: Props) {
  const allUrls = mergeGalleryRefs(mainimage, images, extraImageRefs)

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [imgError, setImgError] = useState<Record<number, boolean>>({})
  const [cacheBuster] = useState<number>(() => Date.now())

  const displayUrls = allUrls.length ? allUrls : []
  const mainSrcRaw = displayUrls[0] ? toSrc(displayUrls[0]) : null
  const mainSrc =
    mainSrcRaw && isManagedMediaUrl(mainSrcRaw)
      ? `${mainSrcRaw}?v=${cacheBuster}`
      : mainSrcRaw

  const openLightbox = (index: number) => setLightboxIndex(index)
  const closeLightbox = () => setLightboxIndex(null)
  const goPrev = () => setLightboxIndex((i) => (i == null ? null : i === 0 ? displayUrls.length - 1 : i - 1))
  const goNext = () => setLightboxIndex((i) => (i == null ? null : i === displayUrls.length - 1 ? 0 : i + 1))

  return (
    <>
      {/* Sabit çerçeve: 16:9 */}
      <div
        className="position-relative rounded overflow-hidden bg-light"
        style={{ aspectRatio: '16/9', cursor: displayUrls.length ? 'pointer' : 'default' }}
        onClick={() => displayUrls.length && openLightbox(0)}
        role={displayUrls.length ? 'button' : undefined}
      >
        {mainSrc ? (
          <Image
            key={mainSrc}
            src={imgError[0] ? placeholder : mainSrc}
            alt={alt}
            fill
            className="object-fit-cover"
            sizes="(max-width: 768px) 100vw, 900px"
            onError={() => setImgError((e) => ({ ...e, 0: true }))}
            onLoad={() => setImgError((e) => ({ ...e, 0: false }))}
            unoptimized={isManagedMediaUrl(String(mainSrc))}
          />
        ) : (
          <Image src={placeholder} alt={alt} fill className="object-fit-cover" />
        )}
        {displayUrls.length > 1 && (
          <span className="position-absolute bottom-0 end-0 m-2 badge bg-dark bg-opacity-75 px-2 py-1">
            <IconifyIcon icon="solar:gallery-bold-duotone" className="me-1" />
            {displayUrls.length} fotoğraf – tıklayın
          </span>
        )}
      </div>

      {/* Küçük önizleme şeridi — 12+ fotoğrafta da görünsün (önceden gizleniyordu) */}
      {displayUrls.length > 1 && (
        <div className="d-flex gap-2 mt-2 flex-wrap overflow-auto pb-1">
          {displayUrls.slice(0, 8).map((url, idx) => {
            const srcRaw = toSrc(url)
            const src = srcRaw && isManagedMediaUrl(srcRaw) ? `${srcRaw}?v=${cacheBuster}` : srcRaw
            const dedupeKey = canonicalMediaKey(url) || url
            return (
              <button
                key={`${dedupeKey}-${idx}`}
                type="button"
                className="border rounded overflow-hidden flex-shrink-0 p-0"
                style={{ width: 72, height: 48 }}
                onClick={(e) => {
                  e.stopPropagation()
                  openLightbox(idx)
                }}
              >
                {src ? (
                  <img
                    src={src}
                    alt=""
                    className="w-100 h-100 object-fit-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none'
                    }}
                  />
                ) : null}
              </button>
            )
          })}
          {displayUrls.length > 8 && (
            <button
              type="button"
              className="border rounded d-flex align-items-center justify-content-center flex-shrink-0 text-muted small"
              style={{ width: 72, height: 48 }}
              onClick={() => openLightbox(0)}
            >
              +{displayUrls.length - 8}
            </button>
          )}
        </div>
      )}

      {/* Lightbox modal */}
      <Modal
        show={lightboxIndex !== null}
        onHide={closeLightbox}
        centered
        size="xl"
        className="modal-lightbox"
        contentClassName="border-0 shadow-lg"
        dialogClassName="modal-lightbox-dialog"
        backdropClassName="bg-dark opacity-75"
      >
        <Modal.Body className="p-0 position-relative">
          {lightboxIndex !== null && displayUrls[lightboxIndex] && (
            <div className="modal-lightbox-viewport">
              <img
                src={
                  (() => {
                    const srcRaw = toSrc(displayUrls[lightboxIndex])
                    if (!srcRaw) return ''
                    return isManagedMediaUrl(srcRaw) ? `${srcRaw}?v=${cacheBuster}` : srcRaw
                  })()
                }
                alt={`${alt} ${lightboxIndex + 1}`}
                className="d-block mx-auto"
                style={{
                  maxWidth: '100%',
                  maxHeight: 'calc(100vh - 5.5rem)',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain',
                }}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = placeholder.src
                }}
              />
            </div>
          )}
          {lightboxIndex !== null && displayUrls.length > 1 && (
            <>
              <button
                type="button"
                className="position-absolute top-50 start-0 translate-middle-y btn btn-light btn-icon rounded-circle shadow ms-2 z-3"
                onClick={(e) => {
                  e.stopPropagation()
                  goPrev()
                }}
              >
                <IconifyIcon icon="solar:alt-arrow-left-bold" width={24} height={24} />
              </button>
              <button
                type="button"
                className="position-absolute top-50 end-0 translate-middle-y btn btn-light btn-icon rounded-circle shadow me-2 z-3"
                onClick={(e) => {
                  e.stopPropagation()
                  goNext()
                }}
              >
                <IconifyIcon icon="solar:alt-arrow-right-bold" width={24} height={24} />
              </button>
            </>
          )}
          <div className="position-absolute top-0 end-0 m-2 z-3">
            <button
              type="button"
              className="btn btn-light btn-icon rounded-circle"
              onClick={closeLightbox}
              aria-label="Kapat"
            >
              <IconifyIcon icon="solar:close-circle-bold" width={28} height={28} />
            </button>
          </div>
          {lightboxIndex !== null && displayUrls.length > 1 && (
            <div
              className="position-absolute bottom-0 start-0 end-0 text-center py-2 text-white small"
              style={{
                background: 'linear-gradient(transparent, rgba(0,0,0,0.75))',
                pointerEvents: 'none',
              }}
            >
              {lightboxIndex + 1} / {displayUrls.length}
            </div>
          )}
        </Modal.Body>
      </Modal>
    </>
  )
}
