'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Button, Form, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import SaleForm from '@/components/crm/SaleForm'

type Props = {
  propertyId: string
  variant?: string
  size?: 'sm' | 'lg'
  className?: string
  onSold?: () => void
  /** Listing price and currency prefill the sale form. */
  price?: number | null
  currency?: string | null
  /** Portfolio advisor, preselected as the advisor who made the sale. */
  advisorId?: string | null
}

type CustomerOption = {
  id: string
  adSoyad: string
  firmaAdi?: string | null
}

type ArchiveReason = 'SOLD' | 'OWNER_WITHDREW' | 'SOLD_BY_OTHER'

export default function PropertySoldButton({
  propertyId,
  variant = 'soft-success',
  size = 'sm',
  className = '',
  onSold,
  price,
  currency,
  advisorId,
}: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [customers, setCustomers] = useState<CustomerOption[]>([])
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [contractFile, setContractFile] = useState<File | null>(null)
  const [archiveReason, setArchiveReason] = useState<ArchiveReason>('SOLD')
  const [archiveNote, setArchiveNote] = useState('')

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  )

  useEffect(() => {
    // The customer list is only needed for the archive reasons; a sale searches buyers itself.
    if (!showModal || archiveReason === 'SOLD') return
    let mounted = true
    const loadCustomers = async () => {
      setLoadingCustomers(true)
      try {
        const res = await fetch('/api/customers', { cache: 'no-store' })
        const data = (await res.json().catch(() => [])) as CustomerOption[]
        if (!mounted) return
        setCustomers(Array.isArray(data) ? data : [])
      } catch {
        if (!mounted) return
        setCustomers([])
        toast.error('Müşteri listesi alınamadı.')
      } finally {
        if (mounted) setLoadingCustomers(false)
      }
    }
    loadCustomers()
    return () => {
      mounted = false
    }
  }, [showModal, archiveReason])

  const handleSold = async () => {
    if (archiveReason === 'SOLD') return // the sale form below has its own save button

    setLoading(true)
    try {
      let contractUrl: string | undefined
      let contractOriginalName: string | undefined
      if (contractFile) {
        if (contractFile.type !== 'application/pdf') {
          toast.error('Satış sözleşmesi PDF olmalıdır.')
          return
        }
        const fd = new FormData()
        fd.append('file', contractFile)
        fd.append('private', '1') // sözleşme şifreli ve erişimi kısıtlı saklanır
        const uploadRes = await fetch('/api/upload', { method: 'POST', body: fd })
        const uploadData = (await uploadRes.json().catch(() => ({}))) as {
          files?: Array<{ url: string; originalName: string }>
          error?: string
        }
        if (!uploadRes.ok || !uploadData.files?.[0]?.url) {
          toast.error(uploadData.error || 'PDF yüklenemedi.')
          return
        }
        contractUrl = uploadData.files[0].url
        contractOriginalName = uploadData.files[0].originalName
      }

      const res = await fetch(`/api/properties/${propertyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark_sold',
          archiveReason,
          archiveNote: archiveNote.trim() || undefined,
          soldTo: selectedCustomer?.adSoyad,
          soldToCustomerId: selectedCustomer?.id,
          contractUrl,
          contractOriginalName,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error((data as { error?: string }).error || 'Satıldı olarak işaretlenemedi')
        return
      }
      toast.success('İlan satıldı olarak arşive alındı.')
      setShowModal(false)
      setSelectedCustomerId('')
      setContractFile(null)
      setArchiveReason('SOLD')
      setArchiveNote('')
      onSold?.()
      router.refresh()
    } catch {
      toast.error('Bir hata oluştu.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        onClick={() => setShowModal(true)}
        disabled={loading}
        title="Satıldı olarak işaretle"
      >
        <IconifyIcon icon="solar:check-circle-broken" className="align-middle fs-18" />
      </Button>

      <Modal show={showModal} onHide={() => !loading && setShowModal(false)} centered size={archiveReason === 'SOLD' ? 'lg' : undefined} backdrop="static">
        <Modal.Header closeButton={!loading}>
          <Modal.Title>Satış veya arşiv işlemi</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Arşiv nedeni</Form.Label>
            <Form.Select
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value as ArchiveReason)}
              disabled={loading}
            >
              <option value="SOLD">Satıldı</option>
              <option value="OWNER_WITHDREW">Mülk sahibi satmaktan vazgeçti</option>
              <option value="SOLD_BY_OTHER">Başkası (diğer emlakçı) sattı</option>
            </Form.Select>
          </Form.Group>
          {archiveReason === 'SOLD' && (
            <SaleForm
              propertyId={propertyId}
              currency={currency || 'TRY'}
              defaultPrice={price}
              defaultSellerId={advisorId}
              onCancel={() => setShowModal(false)}
              onDone={() => {
                toast.success('Satış kaydedildi; ilan yayından ve listelerden kaldırıldı.')
                setShowModal(false)
                onSold?.()
                router.refresh()
              }}
            />
          )}
          <div hidden={archiveReason === "SOLD"}>
          <Form.Group className="mb-3">
            <Form.Label>Alıcı müşteri (isteğe bağlı)</Form.Label>
            <Form.Select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              disabled={loading || loadingCustomers}
            >
              <option value="">{loadingCustomers ? 'Yükleniyor…' : 'Müşteri seçiniz'}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.adSoyad}
                  {c.firmaAdi ? ` (${c.firmaAdi})` : ''}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Not (isteğe bağlı)</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={archiveNote}
              onChange={(e) => setArchiveNote(e.target.value)}
              disabled={loading}
              placeholder="Örn: Mülk sahibi fiyatı yükselttiği için vazgeçti."
            />
          </Form.Group>
          <Form.Group>
            <Form.Label>Satış sözleşmesi (PDF, isteğe bağlı)</Form.Label>
            <Form.Control
              type="file"
              accept="application/pdf,.pdf"
              disabled={loading}
              onChange={(e) => setContractFile((e.target as HTMLInputElement).files?.[0] || null)}
            />
          </Form.Group>
          </div>
        </Modal.Body>
        {archiveReason !== 'SOLD' && (
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)} disabled={loading}>
            Vazgeç
          </Button>
          <Button variant="success" onClick={handleSold} disabled={loading || loadingCustomers}>
            {loading ? 'Kaydediliyor…' : 'Arşive al'}
          </Button>
        </Modal.Footer>
        )}
      </Modal>
    </>
  )
}
