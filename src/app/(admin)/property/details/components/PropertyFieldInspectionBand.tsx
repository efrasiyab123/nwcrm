'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'react-toastify'
import { Alert, Badge, Button } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

type InspectionSummary = {
  id: string
  status: string
  debtFlag: boolean
  lienFlag: boolean
  riskLevel: string
  riskScore: number
  totalIssuesCount: number
  publicReport: { publicSlug: string } | null
} | null

const statusLabels: Record<string, string> = {
  REQUESTED: 'Talep edildi',
  ASSIGNED: 'Atandı',
  IN_PROGRESS: 'Devam ediyor',
  NEEDS_INFO: 'Eksik bilgi',
  COMPLETED: 'Tamamlandı',
  APPROVED: 'Onaylandı',
  REJECTED: 'Reddedildi',
}

export default function PropertyFieldInspectionBand({
  propertyId,
  latestInspection,
}: {
  propertyId: string
  latestInspection: InspectionSummary
}) {
  const router = useRouter()
  const [requesting, setRequesting] = useState(false)

  const hasDebtOrLien = latestInspection?.debtFlag || latestInspection?.lienFlag
  const canRequest = !latestInspection

  const requestInspection = () => {
    setRequesting(true)
    fetch('/api/field-inspections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Saha kontrolü talebi oluşturuldu. Listeye yönlendiriliyorsunuz.')
        router.push('/panel/saha/kontrol')
        router.refresh()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setRequesting(false))
  }

  return (
    <div className="mb-3">
      {hasDebtOrLien && (
        <Alert variant="danger" className="d-flex align-items-center mb-2 py-2">
          <IconifyIcon icon="solar:danger-triangle-bold" className="fs-20 me-2" />
          <div>
            <strong>Borç/Şerh tespit edildi</strong> – Saha kontrolünde belge ekli. Yayın öncesi ek onay önerilir.
          </div>
        </Alert>
      )}
      <div className="d-flex flex-wrap align-items-center gap-2">
        {latestInspection ? (
          <>
            <Badge bg="secondary">
              Saha kontrolü: {statusLabels[latestInspection.status] ?? latestInspection.status}
            </Badge>
            {latestInspection.riskLevel && latestInspection.riskLevel !== 'LOW' && (
              <Badge bg="warning">
                Risk {latestInspection.riskLevel} ({latestInspection.riskScore})
              </Badge>
            )}
            <Link href={`/panel/saha/kontrol/${latestInspection.id}`}>
              <Button variant="soft-primary" size="sm">
                <IconifyIcon icon="solar:clipboard-list-bold" className="me-1" />
                Kontrol detayı
              </Button>
            </Link>
            {latestInspection.publicReport?.publicSlug && (
              <Link href={`/public/inspection/${latestInspection.publicReport.publicSlug}`} target="_blank">
                <Button variant="outline-secondary" size="sm">
                  Alıcı raporu
                </Button>
              </Link>
            )}
          </>
        ) : (
          canRequest && (
            <Button variant="outline-primary" size="sm" onClick={requestInspection} disabled={requesting}>
              <IconifyIcon icon="solar:clipboard-list-bold" className="me-1" />
              Saha kontrolü talep et
            </Button>
          )
        )}
      </div>
    </div>
  )
}
