'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Badge, Button, Card, CardBody, Table } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

type UserMap = { id: string; email: string; firstName: string | null; lastName: string | null }[]

type Property = {
  id: string
  title: string
  city: string | null
  district: string | null
  status: string
  deletedAt: Date | null
}

type Inspection = {
  id: string
  propertyId: string
  status: string
  assignedTo: string | null
  requestedBy: string | null
  totalIssuesCount: number
  riskScore: number
  riskLevel: string
  debtFlag: boolean
  lienFlag: boolean
  createdAt: string
  completedAt: string | null
  property: Property
}

const statusLabels: Record<string, string> = {
  NOT_REQUESTED: 'Talep yok',
  REQUESTED: 'Talep edildi',
  ASSIGNED: 'Atandı',
  IN_PROGRESS: 'Devam ediyor',
  NEEDS_INFO: 'Eksik bilgi',
  COMPLETED: 'Tamamlandı',
  APPROVED: 'Onaylandı',
  REJECTED: 'Reddedildi',
}

const statusVariant: Record<string, string> = {
  NOT_REQUESTED: 'secondary',
  REQUESTED: 'info',
  ASSIGNED: 'primary',
  IN_PROGRESS: 'warning',
  NEEDS_INFO: 'warning',
  COMPLETED: 'success',
  APPROVED: 'success',
  REJECTED: 'danger',
}

const riskVariant: Record<string, string> = {
  LOW: 'success',
  MEDIUM: 'info',
  HIGH: 'warning',
  CRITICAL: 'danger',
}

function assigneeLabel(assignedTo: string | null, users: UserMap): string {
  if (!assignedTo) return '—'
  const u = users.find((x) => x.id === assignedTo || x.email === assignedTo)
  if (u) return [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email
  return assignedTo
}

export default function FieldInspectionListView() {
  const [list, setList] = useState<Inspection[]>([])
  const [users, setUsers] = useState<UserMap>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/field-inspections').then((r) => r.json()),
      fetch('/api/users').then((r) => r.json()),
    ]).then(([listData, usersData]) => {
      if (Array.isArray(listData)) setList(listData)
      if (Array.isArray(usersData)) setUsers(usersData)
    }).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 mb-0 text-muted">Yükleniyor...</p>
        </CardBody>
      </Card>
    )
  }

  return (
    <Card>
      <CardBody>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="card-title mb-0">Saha Kontrol Listesi</h5>
          <span className="text-muted">{list.length} kayıt</span>
        </div>
        <div className="table-responsive">
          <Table hover className="table-centered mb-0">
            <thead>
              <tr>
                <th>İlan</th>
                <th>Durum</th>
                <th>Atanan</th>
                <th>Risk</th>
                <th>Borç/Şerh</th>
                <th>Tarih</th>
                <th className="text-end">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">
                    Henüz saha kontrolü yok. İlan detayından &quot;Saha kontrolü talep et&quot; ile ekleyebilirsiniz.
                  </td>
                </tr>
              ) : (
                list.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link href={`/property/details/${row.propertyId}`} className="text-dark fw-medium">
                        {row.property?.title ?? row.propertyId}
                      </Link>
                      {(row.property?.district || row.property?.city) && (
                        <small className="d-block text-muted">
                          {[row.property.district, row.property.city].filter(Boolean).join(', ')}
                        </small>
                      )}
                    </td>
                    <td>
                      <Badge bg={statusVariant[row.status] ?? 'secondary'}>
                        {statusLabels[row.status] ?? row.status}
                      </Badge>
                    </td>
                    <td>{assigneeLabel(row.assignedTo, users)}</td>
                    <td>
                      <Badge bg={riskVariant[row.riskLevel] ?? 'secondary'}>
                        {row.riskLevel} ({row.riskScore})
                      </Badge>
                    </td>
                    <td>
                      {(row.debtFlag || row.lienFlag) && (
                        <Badge bg="danger">Var</Badge>
                      )}
                      {!row.debtFlag && !row.lienFlag && <span className="text-muted">Yok</span>}
                    </td>
                    <td>
                      <small>
                        {row.completedAt
                          ? new Date(row.completedAt).toLocaleDateString('tr-TR')
                          : new Date(row.createdAt).toLocaleDateString('tr-TR')}
                      </small>
                    </td>
                    <td className="text-end">
                      <Link href={`/panel/saha/kontrol/${row.id}`}>
                        <Button variant="soft-primary" size="sm">
                          <IconifyIcon icon="solar:eye-bold" className="me-1" />
                          Detay
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </CardBody>
    </Card>
  )
}
