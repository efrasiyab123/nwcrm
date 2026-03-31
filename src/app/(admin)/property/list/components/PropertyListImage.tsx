'use client'

import Image from 'next/image'
import { useEffect, useMemo, useState } from 'react'
import placeholder from '@/assets/images/properties/p-1.jpg'
import { isManagedMediaUrl } from '@/lib/mediaRef'

type Props = {
  src: string | null
  alt: string
  className?: string
  width?: number
  height?: number
}

export default function PropertyListImage({ src, alt, className = '', width = 48, height = 48 }: Props) {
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
      width={width}
      height={height}
      className={className}
      onError={() => {
        setUseFallback(true)
        setCacheBuster(Date.now())
      }}
      unoptimized={typeof src === 'string' && isManagedMediaUrl(src)}
    />
  )
}
