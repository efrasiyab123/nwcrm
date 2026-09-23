'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { yupResolver } from '@hookform/resolvers/yup'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'
import { toast } from 'react-toastify'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, FormCheck, Row } from 'react-bootstrap'

import TextFormInput from '@/components/from/TextFormInput'
import TextAreaFormInput from '@/components/from/TextAreaFormInput'

type PropertyRow = {
  id: string
  title: string
  city: string | null
  district: string | null
  status: string
  price: number | null
  currency: string
  propertyType: string
  type: string
}

type OwnerInitialData = {
  id: string
  adSoyad: string
  telefon: string
  email: string
  sehir: string | null
  ilce: string | null
  mahalle: string | null
  adres: string | null
  durum: string | null
  ozelNot: string | null
  talepler: unknown
}

type LinkedProperty = {
  propertyId: string
  title: string
  city?: string | null
  district?: string | null
  status?: string | null
  price?: number | null
  currency?: string | null
  propertyType?: string | null
  type?: string | null
}

const formatTL = (value: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(value)

type FormValues = {
  adSoyad: string
  telefon: string
  email: string
  sehir: string
  ilce: string
  mahalle: string
  adres: string
  durum: string
  ozelNot: string
}

const schema = yup.object({
  adSoyad: yup.string().required('Ad soyad giriniz'),
  telefon: yup.string().required('Telefon giriniz'),
  email: yup.string().email('Geçerli e-posta giriniz').required('E-posta giriniz'),
  sehir: yup.string().defined(),
  ilce: yup.string().defined(),
  mahalle: yup.string().defined(),
  adres: yup.string().defined(),
  durum: yup.string().defined(),
  ozelNot: yup.string().defined(),
})

export default function AddOwner({
  initialData,
  properties,
}: {
  initialData: OwnerInitialData | null
  properties: PropertyRow[]
}) {
  const router = useRouter()
  const isEdit = Boolean(initialData?.id)

  const initialSelected = useMemo<string[]>(() => {
    if (!initialData?.talepler || !Array.isArray(initialData.talepler)) return []
    return (initialData.talepler as LinkedProperty[])
      .map((x) => x.propertyId)
      .filter((x): x is string => Boolean(x))
  }, [initialData?.talepler])

  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>(initialSelected)
  const [propertySearch, setPropertySearch] = useState('')

  const { handleSubmit, control } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      adSoyad: initialData?.adSoyad ?? '',
      telefon: initialData?.telefon ?? '',
      email: initialData?.email ?? '',
      sehir: initialData?.sehir ?? '',
      ilce: initialData?.ilce ?? '',
      mahalle: initialData?.mahalle ?? '',
      adres: initialData?.adres ?? '',
      durum: initialData?.durum ?? 'Aktif',
      ozelNot: initialData?.ozelNot ?? '',
    },
  })

  const filteredProperties = useMemo(() => {
    const q = propertySearch.trim().toLowerCase()
    if (!q) return properties
    return properties.filter((p) =>
      [p.title, p.city ?? '', p.district ?? '', p.propertyType ?? '', p.type ?? ''].join(' ').toLowerCase().includes(q),
    )
  }, [properties, propertySearch])

  const toggleProperty = (propertyId: string) => {
    setSelectedPropertyIds((prev) =>
      prev.includes(propertyId) ? prev.filter((id) => id !== propertyId) : [...prev, propertyId],
    )
  }

  const onSubmit = async (values: FormValues) => {
    try {
      const linkedProperties: LinkedProperty[] = selectedPropertyIds
        .map((id) => properties.find((p) => p.id === id))
        .filter((p): p is PropertyRow => Boolean(p))
        .map((p) => ({
          propertyId: p.id,
          title: p.title,
          city: p.city,
          district: p.district,
          status: p.status,
          price: p.price,
          currency: 'TRY',
          propertyType: p.propertyType,
          type: p.type,
        }))

      const payload = {
        tip: 'Malik',
        adSoyad: values.adSoyad,
        telefon: values.telefon,
        email: values.email,
        sehir: values.sehir || null,
        ilce: values.ilce || null,
        mahalle: values.mahalle || null,
        adres: values.adres || null,
        durum: values.durum || 'Aktif',
        ozelNot: values.ozelNot || null,
        talepler: linkedProperties, // burada talep yerine mülk bağlantısı tutuluyor
        timeline: [],
      }

      const url = isEdit ? `/api/customers/${initialData!.id}` : '/api/customers'
      const method = isEdit ? 'PATCH' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error((json as { error?: string }).error || 'Malik kaydedilemedi')
        return
      }

      toast.success(isEdit ? 'Malik güncellendi' : 'Malik kaydedildi')
      router.push('/owners/list-view')
      router.refresh()
    } catch {
      toast.error('Kaydetme sırasında hata oluştu')
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle as="h4">{isEdit ? 'Malik Düzenle' : 'Yeni Malik'}</CardTitle>
        </CardHeader>
        <CardBody>
          <Row className="g-3">
            <Col lg={4}>
              <TextFormInput control={control} name="adSoyad" label="Ad Soyad" placeholder="Ad Soyad" />
            </Col>
            <Col lg={4}>
              <TextFormInput control={control} name="telefon" label="Telefon" placeholder="05xx xxx xx xx" />
            </Col>
            <Col lg={4}>
              <TextFormInput control={control} name="email" label="E-posta" placeholder="ornek@email.com" />
            </Col>

            <Col lg={4}>
              <TextFormInput control={control} name="sehir" label="Şehir" placeholder="Şehir" />
            </Col>
            <Col lg={4}>
              <TextFormInput control={control} name="ilce" label="İlçe" placeholder="İlçe" />
            </Col>
            <Col lg={4}>
              <TextFormInput control={control} name="mahalle" label="Mahalle" placeholder="Mahalle" />
            </Col>

            <Col lg={6}>
              <TextFormInput control={control} name="durum" label="Durum" placeholder="Aktif / Pasif" />
            </Col>
            <Col lg={6}>
              <TextFormInput control={control} name="adres" label="Adres" placeholder="Adres" />
            </Col>

            <Col lg={12}>
              <TextAreaFormInput control={control} name="ozelNot" label="Özel Not" rows={3} placeholder="Not..." />
            </Col>
          </Row>
        </CardBody>
      </Card>

      <Card className="mt-3">
        <CardHeader className="d-flex justify-content-between align-items-center gap-2">
          <CardTitle as="h5" className="mb-0">
            Mülk Ekle (Mevcut İlandan Eşle)
          </CardTitle>
          <input
            type="text"
            className="form-control form-control-sm"
            style={{ maxWidth: 320 }}
            placeholder="Başlık / şehir / ilçe ara..."
            value={propertySearch}
            onChange={(e) => setPropertySearch(e.target.value)}
          />
        </CardHeader>
        <CardBody style={{ maxHeight: 420, overflow: 'auto' }}>
          {filteredProperties.length === 0 ? (
            <p className="text-muted mb-0">Eşlenecek mülk bulunamadı.</p>
          ) : (
            filteredProperties.map((p) => (
              <div key={p.id} className="d-flex align-items-center justify-content-between border rounded p-2 mb-2">
                <FormCheck
                  id={`prop-${p.id}`}
                  checked={selectedPropertyIds.includes(p.id)}
                  onChange={() => toggleProperty(p.id)}
                  label={
                    <span>
                      <strong>{p.title}</strong>
                      <span className="text-muted ms-2">
                        {[p.city, p.district].filter(Boolean).join(' / ')}
                        {p.price != null ? ` - ${formatTL(p.price)}` : ''}
                      </span>
                    </span>
                  }
                />
                <span className={`badge bg-${p.status === 'Active' ? 'success' : 'secondary'}-subtle text-${p.status === 'Active' ? 'success' : 'secondary'}`}>
                  {p.status}
                </span>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      <div className="mt-3 d-flex gap-2">
        <Button variant="success" type="submit">
          {isEdit ? 'Güncelle' : 'Kaydet'}
        </Button>
        <Link href="/owners/list-view" className="btn btn-outline-secondary">
          İptal
        </Link>
      </div>
    </form>
  )
}

