'use client'

import type { Property } from '@prisma/client'
import TextAreaFormInput from '@/components/from/TextAreaFormInput'
import TextFormInput from '@/components/from/TextFormInput'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { yupResolver } from '@hookform/resolvers/yup'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'
import { toast } from 'react-toastify'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type FormValues = {
  name: string
  description: string
  zipCode: string
  propertyType: string
  type: string
  status: string
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  sqftGross: number | null
  floor: number | null
  city: string
  district: string
  neighborhood: string
  address: string
  ownerName: string
  ownerPhone: string
  ownerEmail: string
  currency: string
}

const schema = yup.object({
  name: yup.string().required('Başlık gerekli'),
  description: yup.string().required('Açıklama gerekli'),
  zipCode: yup.string().required('Posta kodu gerekli'),
}) as yup.SchemaOf<FormValues>

export default function PropertyEditForm({ property }: { property: Property }) {
  const router = useRouter()
  const {
    handleSubmit,
    control,
    register,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      name: property.title,
      description: property.description ?? '',
      zipCode: property.zipCode ?? '',
      propertyType: property.propertyType ?? 'Daire',
      type: property.type ?? 'Sale',
      status: property.status ?? 'Active',
      price: property.price,
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      sqftGross: property.sqftGross,
      floor: property.floor,
      city: property.city ?? '',
      district: property.district ?? '',
      neighborhood: property.neighborhood ?? '',
      address: property.address ?? '',
      ownerName: property.ownerName ?? '',
      ownerPhone: property.ownerPhone ?? '',
      ownerEmail: property.ownerEmail ?? '',
      currency: property.currency && property.currency !== 'USD' ? property.currency : 'TL',
    },
  })

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await fetch(`/api/properties/${property.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          description: values.description,
          zipCode: values.zipCode,
          propertyType: values.propertyType,
          type: values.type,
          status: values.status,
          price: values.price != null ? Number(values.price) : null,
          bedrooms: values.bedrooms != null ? Number(values.bedrooms) : null,
          bathrooms: values.bathrooms != null ? Number(values.bathrooms) : null,
          sqftGross: values.sqftGross != null ? Number(values.sqftGross) : null,
          floor: values.floor != null ? Number(values.floor) : null,
          city: values.city,
          district: values.district,
          neighborhood: values.neighborhood,
          address: values.address,
          ownerName: values.ownerName,
          ownerPhone: values.ownerPhone,
          ownerEmail: values.ownerEmail,
          currency: values.currency,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error((data as { error?: string }).error || 'Güncellenemedi')
        return
      }
      toast.success('İlan güncellendi.')
      router.push(`/property/details/${property.id}`)
      router.refresh()
    } catch {
      toast.error('Bir hata oluştu.')
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Row>
        <Col xl={9} lg={8}>
          <Card>
            <CardHeader>
              <CardTitle as="h4">Genel Bilgiler</CardTitle>
            </CardHeader>
            <CardBody>
              <Row>
                <Col lg={6}>
                  <TextFormInput control={control} name="name" label="Başlık" placeholder="İlan başlığı" />
                </Col>
                <Col lg={6}>
                  <TextFormInput control={control} name="propertyType" label="Tip" placeholder="Daire, Villa vb." />
                </Col>
                <Col lg={4}>
                  <label className="form-label">İlan Türü</label>
                  <select className="form-select" {...register('type')}>
                    <option value="Satilik">Satılık</option>
                    <option value="Kiralik">Kiralık</option>
                    <option value="Gunluk Kiralik">Günlük Kiralık</option>
                    <option value="Devren">Devren</option>
                  </select>
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="price" label="Fiyat" placeholder="0" />
                </Col>
                <Col lg={4}>
                  <label className="form-label">Para birimi</label>
                  <select className="form-select" {...register('currency')}>
                    <option value="TL">TL</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="bedrooms" label="Oda" placeholder="0" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="bathrooms" label="Banyo" placeholder="0" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="sqftGross" label="m²" placeholder="0" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="floor" label="Kat" placeholder="0" />
                </Col>
                <Col lg={12}>
                  <TextAreaFormInput control={control} name="description" label="Açıklama" rows={3} placeholder="Açıklama" />
                </Col>
              </Row>
            </CardBody>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle as="h4">Konum</CardTitle>
            </CardHeader>
            <CardBody>
              <Row>
                <Col lg={12}>
                  <TextFormInput control={control} name="address" label="Adres" placeholder="Adres" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="city" label="İl" placeholder="İl" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="district" label="İlçe" placeholder="İlçe" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="neighborhood" label="Mahalle" placeholder="Mahalle" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="zipCode" label="Posta kodu" placeholder="Posta kodu" />
                </Col>
              </Row>
            </CardBody>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle as="h4">Sahip / İletişim</CardTitle>
            </CardHeader>
            <CardBody>
              <Row>
                <Col lg={4}>
                  <TextFormInput control={control} name="ownerName" label="Sahip adı" placeholder="Ad soyad" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="ownerPhone" label="Telefon" placeholder="Telefon" />
                </Col>
                <Col lg={4}>
                  <TextFormInput control={control} name="ownerEmail" label="E-posta" placeholder="E-posta" />
                </Col>
              </Row>
            </CardBody>
          </Card>
          <div className="d-flex gap-2 justify-content-end mb-4">
            <Button variant="outline-secondary" asChild>
              <Link href={`/property/details/${property.id}`}>İptal</Link>
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </div>
        </Col>
      </Row>
    </form>
  )
}
