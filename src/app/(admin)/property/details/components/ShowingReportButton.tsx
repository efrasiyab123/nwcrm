'use client'

import { useState } from 'react'
import { Button } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import ShowingFeedbackFormModal from '@/components/crm/ShowingFeedbackFormModal'

type Props = { propertyId: string; defaultCurrency?: string | null }

/** İlan detayı sağ üst: boş A4 formu tek tıkla yazdır, doldurulan formu sisteme gir. */
export default function ShowingReportButton({ propertyId, defaultCurrency }: Props) {
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  return (
    <div className="d-flex flex-wrap gap-2">
      <a
        className="btn btn-outline-primary"
        href={`/api/properties/${encodeURIComponent(propertyId)}/showing-report`}
        target="_blank"
        rel="noopener noreferrer">
        <IconifyIcon icon="solar:printer-broken" className="me-1" />
        Boş Form Yazdır
      </a>
      <Button
        variant="primary"
        onClick={() => {
          setFormKey((k) => k + 1)
          setOpen(true)
        }}>
        <IconifyIcon icon="solar:document-add-broken" className="me-1" />
        Değerlendirme Gir
      </Button>
      <ShowingFeedbackFormModal key={formKey} show={open} onHide={() => setOpen(false)} propertyId={propertyId} defaultCurrency={defaultCurrency} />
    </div>
  )
}
