'use client'

import { resolveMediaUrl } from '@/lib/mediaRef'

type Props = {
  promoVideo: string | null
  title: string
}

export default function PropertyDetailPromoVideo({ promoVideo, title }: Props) {
  const src = resolveMediaUrl(promoVideo)
  if (!src) return null

  return (
    <div className="mt-3">
      <h6 className="text-muted text-uppercase small fw-semibold mb-2">Tanıtım videosu</h6>
      <video
        src={src}
        controls
        playsInline
        className="w-100 rounded border bg-dark"
        style={{ maxHeight: 420 }}
        aria-label={`${title} tanıtım videosu`}
      />
    </div>
  )
}
