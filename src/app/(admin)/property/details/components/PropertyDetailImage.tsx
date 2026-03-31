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

export default function PropertyDetailImage({ src, alt, className = '', width = 900, height = 500 }: Props) {
  const [useFallback, setUseFallback] = useState(false)
  const [cacheBuster, setCacheBuster] = useState<number>(() => Date.now())
  useEffect(() => {
    setUseFallback(false)
    setCacheBuster(Date.now())
  }, [src])
  const usePlaceholder = !src || useFallback
  const effectiveSrc = useMemo(() => {
    if (usePlaceholder) return placeholder
    if (typeof src === 'string' && isManagedMediaUrl(src)) return `${src}?v=${cacheBuster}`
    return src
  }, [cacheBuster, src, usePlaceholder])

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
