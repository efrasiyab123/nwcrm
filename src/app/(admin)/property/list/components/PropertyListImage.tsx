'use client'

import Image from 'next/image'
import { useState } from 'react'
import placeholder from '@/assets/images/properties/p-1.jpg'

type Props = {
  src: string | null
  alt: string
  className?: string
  width?: number
  height?: number
}

export default function PropertyListImage({ src, alt, className = '', width = 48, height = 48 }: Props) {
  const [useFallback, setUseFallback] = useState(false)
  const [cacheBuster] = useState<number>(() => Date.now())
  const usePlaceholder = !src || useFallback
  const effectiveSrc =
    usePlaceholder
      ? placeholder
      : typeof src === 'string' && src.startsWith('/uploads/')
      ? `${src}?v=${cacheBuster}`
      : src

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      width={width}
      height={height}
      className={className}
      onError={() => setUseFallback(true)}
      unoptimized={typeof src === 'string' && src.startsWith('/uploads/')}
    />
  )
}
