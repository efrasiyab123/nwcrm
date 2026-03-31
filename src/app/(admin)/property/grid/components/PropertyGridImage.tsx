'use client'

import Image from 'next/image'
import { useEffect, useMemo, useState } from 'react'
import placeholder from '@/assets/images/properties/p-1.jpg'
import { isManagedMediaUrl } from '@/lib/mediaRef'

type Props = {
  src: string | null
  alt: string
  className?: string
}

export default function PropertyGridImage({ src, alt, className = '' }: Props) {
  const [useFallback, setUseFallback] = useState(false)
  const [cacheBuster, setCacheBuster] = useState<number>(() => Date.now())
  useEffect(() => {
    setUseFallback(false)
    setCacheBuster(Date.now())
  }, [src])
  const usePlaceholder = !src || useFallback
  const effectiveSrc = useMemo(
    () =>
      usePlaceholder
      ? placeholder
      : typeof src === 'string' && isManagedMediaUrl(src)
      ? `${src}?v=${cacheBuster}`
      : src,
    [cacheBuster, src, usePlaceholder]
  )

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      fill
      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
      className={className}
      onError={() => {
        setUseFallback(true)
        setCacheBuster(Date.now())
      }}
      unoptimized={typeof src === 'string' && isManagedMediaUrl(src)}
      style={{ objectFit: 'cover' }}
    />
  )
}
