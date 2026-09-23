'use client'

import Image from 'next/image'
import { useState } from 'react'
import placeholder from '@/assets/images/properties/p-1.jpg'
import { isManagedMediaUrl, resolvePhotoPreview } from '@/lib/mediaRef'

type Props = {
  src: string | null
  alt: string
  className?: string
  width?: number
  height?: number
}

export default function PropertyDetailImage({ src, alt, className = '', width = 900, height = 500 }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const effectiveSrc = !src || src === failedSrc ? placeholder : resolvePhotoPreview(src, 1280) || placeholder

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      width={width}
      height={height}
      className={className}
      onError={() => setFailedSrc(src)}
      unoptimized={typeof src === 'string' && isManagedMediaUrl(src)}
    />
  )
}
