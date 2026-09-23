'use client'

import { resolveMediaUrl } from '@/lib/mediaRef'
import { propertyVideo } from '@/lib/property-media'

type Props = {
  promoVideo: string | null
  title: string
}

export default function PropertyDetailPromoVideo({ promoVideo, title }: Props) {
  let video
  try {
    video = propertyVideo(promoVideo)
  } catch {
    return <p className="text-muted">Video bağlantısı geçersiz; ilanı düzenleyerek güncelleyin.</p>
  }
  if (!video) return null
  if (video.kind === 'youtube')
    return (
      <div className="ratio ratio-16x9 mt-3">
        <iframe
          src={video.embed}
          title={`${title} tanıtım videosu`}
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; picture-in-picture"
        />
      </div>
    )
  if (video.kind === 'instagram')
    return (
      <a className="btn btn-outline-primary mt-3" href={video.ref} target="_blank" rel="noopener noreferrer">
        Instagram videosunu aç ↗
      </a>
    )
  const src = resolveMediaUrl(video.ref)
  if (!src) return null

  return (
    <div className="mt-3">
      <h6 className="text-muted text-uppercase small fw-semibold mb-2">Tanıtım videosu</h6>
      <video
        src={src}
        preload="none"
        controls
        playsInline
        className="w-100 rounded border bg-dark"
        style={{ maxHeight: 420 }}
        aria-label={`${title} tanıtım videosu`}
      />
    </div>
  )
}
