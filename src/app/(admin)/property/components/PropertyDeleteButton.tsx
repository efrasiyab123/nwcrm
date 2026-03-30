'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Props = {
  propertyId: string
  variant?: string
  size?: 'sm' | 'lg'
  className?: string
  onDeleted?: () => void
}

export default function PropertyDeleteButton({
  propertyId,
  variant = 'soft-danger',
  size = 'sm',
  className = '',
  onDeleted,
}: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleDelete = async () => {
    if (!confirm('Bu ilanı silmek istediğinize emin misiniz?')) return
    setLoading(true)
    try {
      const res = await fetch(`/api/properties/${propertyId}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error((data as { error?: string }).error || 'Silinemedi')
        return
      }
      toast.success('İlan silindi.')
      onDeleted?.()
      router.refresh()
    } catch {
      toast.error('Bir hata oluştu.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={handleDelete}
      disabled={loading}
      title="Sil"
    >
      <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
    </Button>
  )
}
