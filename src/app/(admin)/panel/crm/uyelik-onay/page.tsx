'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import PageTitle from '@/components/PageTitle'
import { Badge, Button, Card, CardBody, CardHeader, Col, Form, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

type CustomerItem = { id: string; adSoyad: string; telefon: string; email: string; durum?: string | null }
type PackageItem = { id: string; name: string; code: string; isActive: boolean }
type MembershipItem = {
  id: string
  customerId: string
  packageId: string
  status: string
  panelEnabled: boolean
  approvedAt?: string | null
  expiresAt?: string | null
  customer: CustomerItem
  package: PackageItem
}

const STATUS_VARIANT: Record<string, string> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
}

export default function UyelikOnayPage() {
  const [loading, setLoading] = useState(false)
  const [q, setQ] = useState('')
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [packages, setPackages] = useState<PackageItem[]>([])
  const [memberships, setMemberships] = useState<MembershipItem[]>([])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [customerRes, packageRes, membershipRes] = await Promise.all([
        fetch('/api/customers?tip=Malik', { cache: 'no-store' }),
        fetch('/api/crm/portal-packages', { cache: 'no-store' }),
        fetch(`/api/crm/portal-memberships${q ? `?q=${encodeURIComponent(q)}` : ''}`, { cache: 'no-store' }),
      ])
      const customerData = (await customerRes.json().catch(() => [])) as CustomerItem[]
      const packageData = (await packageRes.json().catch(() => [])) as PackageItem[]
      const membershipData = (await membershipRes.json().catch(() => [])) as MembershipItem[]
      setCustomers(Array.isArray(customerData) ? customerData : [])
      setPackages(Array.isArray(packageData) ? packageData : [])
      setMemberships(Array.isArray(membershipData) ? membershipData : [])
    } catch {
      toast.error('Veriler alınamadı')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const membershipByCustomer = useMemo(() => {
    const map = new Map<string, MembershipItem>()
    memberships.forEach((m) => map.set(m.customerId, m))
    return map
  }, [memberships])

  const rows = useMemo(() => {
    const norm = q.trim().toLocaleLowerCase('tr')
    return customers.filter((c) => {
      if (!norm) return true
      return `${c.adSoyad} ${c.telefon} ${c.email}`.toLocaleLowerCase('tr').includes(norm)
    })
  }, [customers, q])

  const createPackage = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const name = String(form.get('name') || '').trim()
    const code = String(form.get('code') || '').trim()
    if (!name || !code) {
      toast.error('Paket adı ve kodu zorunlu')
      return
    }
    const res = await fetch('/api/crm/portal-packages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, code, isActive: true, featureMatrix: {} }),
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      toast.error(data.error || 'Paket eklenemedi')
      return
    }
    toast.success('Paket eklendi')
    ;(e.target as HTMLFormElement).reset()
    fetchAll()
  }

  const updateMembership = async (customerId: string, payload: { packageId: string; status: string; panelEnabled: boolean }) => {
    const res = await fetch(`/api/crm/portal-memberships/${customerId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      toast.error(data.error || 'Üyelik güncellenemedi')
      return
    }
    toast.success('Üyelik güncellendi')
    fetchAll()
  }

  const createInvite = async (customerId: string) => {
    const res = await fetch(`/api/crm/portal-memberships/${customerId}/invite`, { method: 'POST' })
    const data = (await res.json().catch(() => ({}))) as { error?: string; inviteUrl?: string }
    if (!res.ok) {
      toast.error(data.error || 'Davet linki üretilemedi')
      return
    }
    if (data.inviteUrl) await navigator.clipboard.writeText(data.inviteUrl)
    toast.success('Davet linki üretildi ve panoya kopyalandı')
  }

  return (
    <>
      <PageTitle title="Üyelik & Yetki Onay" subName="CRM" />
      <Row className="g-3">
        <Col lg={4}>
          <Card>
            <CardHeader className="fw-semibold">Yeni Paket</CardHeader>
            <CardBody>
              <Form onSubmit={createPackage} className="d-flex flex-column gap-2">
                <Form.Control name="name" placeholder="Paket adı (örn: Gold)" />
                <Form.Control name="code" placeholder="Paket kodu (örn: GOLD)" />
                <Button type="submit">Paket Ekle</Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col lg={8}>
          <Card>
            <CardHeader className="fw-semibold">Müşteri Üyelikleri</CardHeader>
            <CardBody>
              <Form.Control
                placeholder="Malik ara (ad, telefon, email)"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="mb-3"
              />
              <div className="table-responsive">
                <Table hover>
                  <thead>
                    <tr>
                      <th>Malik</th>
                      <th>Durum</th>
                      <th>Paket</th>
                      <th>Panel</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((c) => {
                      const m = membershipByCustomer.get(c.id)
                      const selectedPackageId = m?.packageId || ''
                      const selectedStatus = m?.status || 'PENDING'
                      const panelEnabled = !!m?.panelEnabled
                      return (
                        <tr key={c.id}>
                          <td>
                            <div className="fw-semibold">{c.adSoyad}</div>
                            <div className="small text-muted">{c.telefon}</div>
                          </td>
                          <td>
                            <Badge bg={STATUS_VARIANT[selectedStatus] || 'secondary'}>{selectedStatus}</Badge>
                          </td>
                          <td>
                            <Form.Select
                              size="sm"
                              value={selectedPackageId}
                              onChange={(e) =>
                                updateMembership(c.id, {
                                  packageId: e.target.value,
                                  status: selectedStatus,
                                  panelEnabled,
                                })
                              }
                            >
                              <option value="">Paket seç</option>
                              {packages
                                .filter((p) => p.isActive || p.id === selectedPackageId)
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({p.code})
                                  </option>
                                ))}
                            </Form.Select>
                          </td>
                          <td>
                            <Form.Check
                              type="switch"
                              checked={panelEnabled}
                              onChange={(e) => {
                                if (!selectedPackageId) return toast.info('Önce paket seçin')
                                updateMembership(c.id, {
                                  packageId: selectedPackageId,
                                  status: e.target.checked ? 'APPROVED' : 'PENDING',
                                  panelEnabled: e.target.checked,
                                })
                              }}
                            />
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <Button
                                size="sm"
                                variant="outline-success"
                                onClick={() => {
                                  if (!selectedPackageId) return toast.info('Önce paket seçin')
                                  updateMembership(c.id, { packageId: selectedPackageId, status: 'APPROVED', panelEnabled: true })
                                }}
                              >
                                Onayla
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-danger"
                                onClick={() => {
                                  if (!selectedPackageId) return toast.info('Önce paket seçin')
                                  updateMembership(c.id, { packageId: selectedPackageId, status: 'REJECTED', panelEnabled: false })
                                }}
                              >
                                Reddet
                              </Button>
                              <Button size="sm" variant="outline-primary" onClick={() => createInvite(c.id)}>
                                Davet Linki
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {!rows.length && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          {loading ? 'Yükleniyor...' : 'Kayıt bulunamadı'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </>
  )
}
