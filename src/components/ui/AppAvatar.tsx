'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import avatar1 from '@/assets/images/users/avatar-1.jpg'

type Props = {
  src?: string
  alt: string
  size?: number
  className?: string
}

export default function AppAvatar({ src, alt, size = 36, className }: Props) {
  const initial = useMemo(() => {
    if (!src || !src.trim()) return avatar1
    if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('/')) return src
    return `/uploads/${src}`
  }, [src])

  const [imgSrc, setImgSrc] = useState<string | typeof avatar1>(initial)

  return (
    <Image
      src={imgSrc}
      alt={alt}
      width={size}
      height={size}
      className={className}
      onError={() => setImgSrc(avatar1)}
      unoptimized={typeof imgSrc === 'string'}
    />
  )
}
