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

export default function PropertyDetailImage({ src, alt, className = '', width = 900, height = 500 }: Props) {
  const [useFallback, setUseFallback] = useState(false)
  const usePlaceholder = !src || useFallback
  const effectiveSrc = usePlaceholder ? placeholder : src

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
