'use client'

import Image from 'next/image'
import { useState } from 'react'
import placeholder from '@/assets/images/properties/p-1.jpg'

type Props = {
  src: string | null
  alt: string
  className?: string
}

export default function PropertyGridImage({ src, alt, className = '' }: Props) {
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
      fill
      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
      className={className}
      onError={() => setUseFallback(true)}
      unoptimized={typeof src === 'string' && src.startsWith('/uploads/')}
      style={{ objectFit: 'cover' }}
    />
  )
}
