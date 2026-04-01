'use client'

import { useEffect, useMemo, useState } from 'react'
import PageTitle from '@/components/PageTitle'
import { Button, Card, CardBody, CardHeader, Col, Form, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

type CustomerItem = { id: string; adSoyad: string; telefon: string }
type PropertyItem = { id: string; title: string; city?: string | null; district?: string | null; status?: string | null }
type AccessItem = {
  id: string
  customerId: string
  propertyId: string
  visibilityFlags?: Record<string, boolean>
  customer: CustomerItem
  property: PropertyItem
}

const defaultFlags = {
  showSold: false,
  showViewCount: true,
  showDeedPayment: false,
}

export default function MusteriPanelAyarPage() {
  const [loading, setLoading] = useState(false)
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [properties, setProperties] = useState<PropertyItem[]>([])
  const [accessList, setAccessList] = useState<AccessItem[]>([])

  const [customerId, setCustomerId] = useState('')
  const [propertyId, setPropertyId] = useState('')
  const [flags, setFlags] = useState(defaultFlags)

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [customerRes, propertyRes, accessRes] = await Promise.all([
        fetch('/api/customers', { cache: 'no-store' }),
        fetch('/api/properties', { cache: 'no-store' }),
        fetch('/api/crm/customer-property-access', { cache: 'no-store' }),
      ])
      const customerData = (await customerRes.json().catch(() => [])) as CustomerItem[]
      const propertyData = (await propertyRes.json().catch(() => [])) as PropertyItem[]
      const accessData = (await accessRes.json().catch(() => [])) as AccessItem[]
      setCustomers(Array.isArray(customerData) ? customerData : [])
      setProperties(Array.isArray(propertyData) ? propertyData : [])
      setAccessList(Array.isArray(accessData) ? accessData : [])
    } catch {
      toast.error('Veriler alınamadı')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [])

  const filteredAccess = useMemo(
    () => (customerId ? accessList.filter((x) => x.customerId === customerId) : accessList),
    [accessList, customerId],
  )

  const addAccess = async () => {
    if (!customerId || !propertyId) {
      toast.info('Müşteri ve mülk seçin')
      return
    }
    const res = await fetch('/api/crm/customer-property-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId,
        propertyId,
        visibilityFlags: flags,
      }),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) {
      toast.error(data.error || 'Kayıt eklenemedi')
      return
    }
    toast.success('Erişim kaydı eklendi')
    setPropertyId('')
    fetchAll()
  }

  const removeAccess = async (id: string) => {
    const res = await fetch(`/api/crm/customer-property-access/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      toast.error(data.error || 'Kayıt silinemedi')
      return
    }
    toast.success('Erişim kaydı silindi')
    fetchAll()
  }

  return (
    <>
      <PageTitle title="Müşteri Panel Ayarları" subName="CRM" />
      <Row className="g-3">
        <Col xl={4}>
          <Card>
            <CardHeader className="fw-semibold">Yeni Mülk Erişimi</CardHeader>
            <CardBody className="d-flex flex-column gap-2">
              <Form.Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Müşteri seç</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.adSoyad} - {c.telefon}
                  </option>
                ))}
              </Form.Select>
              <Form.Select value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
                <option value="">Mülk seç</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </Form.Select>

              <Form.Check
                label="Satıldı bilgisi görünsün"
                checked={flags.showSold}
                onChange={(e) => setFlags((prev) => ({ ...prev, showSold: e.target.checked }))}
              />
              <Form.Check
                label="Görüntülenme bilgisi görünsün"
                checked={flags.showViewCount}
                onChange={(e) => setFlags((prev) => ({ ...prev, showViewCount: e.target.checked }))}
              />
              <Form.Check
                label="Tapu ödeme alanı görünsün"
                checked={flags.showDeedPayment}
                onChange={(e) => setFlags((prev) => ({ ...prev, showDeedPayment: e.target.checked }))}
              />

              <Button onClick={addAccess}>Erişim Kaydet</Button>
            </CardBody>
          </Card>
        </Col>
        <Col xl={8}>
          <Card>
            <CardHeader className="fw-semibold">Kayıtlı Erişimler</CardHeader>
            <CardBody>
              <div className="table-responsive">
                <Table hover>
                  <thead>
                    <tr>
                      <th>Müşteri</th>
                      <th>Mülk</th>
                      <th>Yetki Bayrakları</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAccess.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <div className="fw-semibold">{a.customer?.adSoyad}</div>
                          <div className="small text-muted">{a.customer?.telefon}</div>
                        </td>
                        <td>
                          <div className="fw-semibold">{a.property?.title}</div>
                          <div className="small text-muted">
                            {[a.property?.city, a.property?.district].filter(Boolean).join(' / ') || '-'}
                          </div>
                        </td>
                        <td className="small">
                          <div>Satıldı: {a.visibilityFlags?.showSold ? 'Evet' : 'Hayır'}</div>
                          <div>Görüntülenme: {a.visibilityFlags?.showViewCount ? 'Evet' : 'Hayır'}</div>
                          <div>Tapu ödeme: {a.visibilityFlags?.showDeedPayment ? 'Evet' : 'Hayır'}</div>
                        </td>
                        <td>
                          <Button size="sm" variant="outline-danger" onClick={() => removeAccess(a.id)}>
                            Sil
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {!filteredAccess.length && (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          {loading ? 'Yükleniyor...' : 'Erişim kaydı bulunamadı'}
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
