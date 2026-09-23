'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import PageTitle from '@/components/PageTitle'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

type OwnerRow = {
  id: string
  adSoyad: string
  telefon: string
  email: string
  sehir: string | null
  ilce: string | null
  durum: string | null
  talepler: unknown
  createdAt: Date
}

type LinkedProperty = {
  price?: number | null
  propertyId?: string
  title?: string
  city?: string
  district?: string
  status?: string
}

const formatTL = (value: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(value)

function propertySummary(value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) return '—'
  const arr = value as LinkedProperty[]
  return arr
    .map((p) => {
      const name = p.title || p.propertyId || 'Mülk'
      const loc = [p.city, p.district].filter(Boolean).join('/')
      const priceText = typeof p.price === 'number' ? formatTL(p.price) : ''
      const status = p.status ? `(${p.status})` : ''
      return [name, loc, priceText, status].filter(Boolean).join(' ')
    })
    .join(' | ')
}

export default function OwnerListTable({ ownerData }: { ownerData: OwnerRow[] }) {
  const [alerts, setAlerts] = useState<Record<string, { activeCount: number; hasActiveLien: boolean }>>({})

  useEffect(() => {
    let mounted = true
    Promise.all(
      ownerData.map(async (o) => {
        try {
          const res = await fetch(`/api/uyap/icra/alerts/customer/${o.id}`)
          const data = await res.json()
          return [o.id, { activeCount: Number(data?.activeCount || 0), hasActiveLien: Boolean(data?.hasActiveLien) }] as const
        } catch {
          return [o.id, { activeCount: 0, hasActiveLien: false }] as const
        }
      }),
    ).then((rows) => {
      if (!mounted) return
      const map: Record<string, { activeCount: number; hasActiveLien: boolean }> = {}
      for (const [id, v] of rows) map[id] = v
      setAlerts(map)
    })
    return () => { mounted = false }
  }, [ownerData])

  return (
    <>
      <PageTitle subName="Malikler" title="Malik Listesi" />
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center border-bottom">
              <CardTitle as="h4" className="mb-0">
                Tüm Malikler
              </CardTitle>
              <div className="d-flex gap-2">
                <Link href="/owners/add" className="btn btn-primary btn-sm">
                  Yeni Malik
                </Link>
                <Link href="/customers/list-view" className="btn btn-outline-secondary btn-sm">
                  Müşteriler
                </Link>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              <div className="table-responsive">
                <table className="table align-middle text-nowrap table-hover table-centered mb-0">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th>Ad Soyad</th>
                      <th>Telefon</th>
                      <th>E-posta</th>
                      <th>Konum</th>
                      <th>Eşleşen Mülkler</th>
                      <th>Aktif Haciz</th>
                      <th>Durum</th>
                      <th>Kayıt</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ownerData.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center text-muted py-5">
                          Henüz malik yok.{' '}
                          <Link href="/owners/add" className="text-primary">
                            Malik ekleyin
                          </Link>
                          .
                        </td>
                      </tr>
                    ) : (
                      ownerData.map((item) => (
                        <tr key={item.id}>
                          <td className="fw-medium">{item.adSoyad}</td>
                          <td>{item.telefon}</td>
                          <td>{item.email}</td>
                          <td>{[item.sehir, item.ilce].filter(Boolean).join(' / ') || '—'}</td>
                          <td style={{ maxWidth: 420 }} className="text-wrap">
                            <span className="small">{propertySummary(item.talepler)}</span>
                          </td>
                          <td>
                            {alerts[item.id]?.hasActiveLien ? (
                              <span className="badge bg-danger-subtle text-danger">{alerts[item.id]?.activeCount || 0} kayıt</span>
                            ) : (
                              <span className="badge bg-success-subtle text-success">Yok</span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`badge bg-${item.durum === 'Aktif' ? 'success' : 'secondary'}-subtle text-${
                                item.durum === 'Aktif' ? 'success' : 'secondary'
                              }`}>
                              {item.durum || '—'}
                            </span>
                          </td>
                          <td>{new Date(item.createdAt).toLocaleDateString('tr-TR')}</td>
                          <td>
                            <Link href={`/owners/add?edit=${item.id}`} className="btn btn-soft-primary btn-sm">
                              <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </>
  )
}

