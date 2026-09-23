'use client'

import Image from 'next/image'
import { useState } from 'react'
import placeholder from '@/assets/images/properties/p-1.jpg'
import { isManagedMediaUrl, resolvePhotoPreview } from '@/lib/mediaRef'

type Props = {
  src: string | null
  alt: string
  className?: string
}

export default function PropertyGridImage({ src, alt, className = '' }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const effectiveSrc = !src || src === failedSrc ? placeholder : resolvePhotoPreview(src, 320) || placeholder

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      fill
      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
      className={className}
      onError={() => setFailedSrc(src)}
      unoptimized={typeof src === 'string' && isManagedMediaUrl(src)}
      style={{ objectFit: 'cover' }}
    />
  )
}
