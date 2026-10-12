'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Props = {
  propertyId: string
  compact?: boolean
  canDelete?: boolean
}

export default function PropertyArchiveActionsButton({ propertyId, compact = false, canDelete = false }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const callAction = async (action: 'restore_from_archive' | 'hard_delete') => {
    setLoading(true)
    try {
      const res = await fetch(`/api/properties/${propertyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        toast.error(data.error || 'Islem basarisiz oldu.')
        return false
      }
      return true
    } catch {
      toast.error('Baglanti hatasi olustu.')
      return false
    } finally {
      setLoading(false)
    }
  }

  const handleRestore = async () => {
    if (!confirm('Bu ilani arsivden cikarmak istiyor musunuz?')) return
    const ok = await callAction('restore_from_archive')
    if (!ok) return
    toast.success('Ilan arsivden cikarildi.')
    router.refresh()
  }

  const handleHardDelete = async () => {
    if (!confirm('Bu ilani kalici olarak silmek istiyor musunuz? Bu islem geri alinmaz.')) return
    const ok = await callAction('hard_delete')
    if (!ok) return
    toast.success('Ilan kalici olarak silindi.')
    router.refresh()
  }

  if (compact) {
    return (
      <div className="d-flex gap-1">
        <Button variant="soft-success" size="sm" onClick={handleRestore} disabled={loading} title="Arsivden Cikar">
          <IconifyIcon icon="solar:restart-bold-duotone" className="align-middle fs-18" />
        </Button>
        {canDelete && <Button variant="soft-danger" size="sm" onClick={handleHardDelete} disabled={loading} title="Komple Sil">
          <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
        </Button>}
      </div>
    )
  }

  return (
    <div className="d-flex gap-2">
      <Button variant="outline-success" size="sm" onClick={handleRestore} disabled={loading}>
        <IconifyIcon icon="solar:restart-bold-duotone" className="me-1" />
        Arsivden Cikar
      </Button>
      {canDelete && <Button variant="outline-danger" size="sm" onClick={handleHardDelete} disabled={loading}>
        <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="me-1" />
        Komple Sil
      </Button>}
    </div>
  )
}
