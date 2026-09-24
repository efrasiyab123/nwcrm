'use client'

import { useState } from 'react'
import Image from 'next/image'
import { avatarSource } from '@/lib/avatar'

type Props = {
  src?: string
  alt: string
  size?: number
  className?: string
}

export default function AppAvatar({ src, alt, size = 36, className }: Props) {
  const normalized = avatarSource(src)
  const [failedSource, setFailedSource] = useState<string | null>(null)
  const imgSrc = normalized && normalized !== failedSource ? normalized : '/images/avatar-placeholder.svg'

  return (
    <Image
      src={imgSrc}
      alt={alt}
      width={size}
      height={size}
      className={className}
      onError={() => setFailedSource(normalized)}
      style={{ objectFit: 'cover' }}
      unoptimized={typeof imgSrc === 'string'}
    />
  )
}
