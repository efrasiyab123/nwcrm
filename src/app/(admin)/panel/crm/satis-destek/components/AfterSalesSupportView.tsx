'use client'

import { ChangeEvent, useMemo, useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { toast } from 'react-toastify'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import TextFormInput from '@/components/from/TextFormInput'
import TextAreaFormInput from '@/components/from/TextAreaFormInput'

type Person = {
  id: string
  adSoyad: string
  telefon: string
  email: string
}

type Property = {
  id: string
  title: string
  city: string | null
  district: string | null
  status: string
  price: number | null
  currency: string
  deletedAt: Date | null
}

type RecordRow = {
  id: string
  complaintTitle: string
  complaintText: string
  complaintPhotos?: string[] | null
  complaintDocuments?: string[] | null
  priority?: string
  status: string
  soldAt: Date | null
  internalNote: string | null
  createdAt: Date
  customer: Person
  owner: Person | null
  property: Property | null
}

type FormValues = {
  customerId: string
  ownerId: string
  propertyId: string
  complaintTitle: string
  complaintText: string
  soldAt: string
  priority: string
  status: string
  internalNote: string
}

const schema = yup.object({
  customerId: yup.string().required('Müşteri seçiniz'),
  ownerId: yup.string(),
  propertyId: yup.string(),
  complaintTitle: yup.string().required('Şikayet başlığı zorunlu'),
  complaintText: yup.string().required('Şikayet metni zorunlu'),
  soldAt: yup.string(),
  priority: yup.string().required('Aciliyet zorunlu'),
  status: yup.string().required('Durum zorunlu'),
  internalNote: yup.string(),
}) as yup.ObjectSchema<FormValues>

const formatMoneyTRY = (value: number | null | undefined) => {
  if (typeof value !== 'number') return '—'
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(value)
}

const priorityRank: Record<string, number> = {
  Acil: 4,
  Yüksek: 3,
  Orta: 2,
  Düşük: 1,
}

const priorityBadge = (value: string | undefined) => {
  if (value === 'Acil') return 'danger'
  if (value === 'Yüksek') return 'warning'
  if (value === 'Düşük') return 'secondary'
  return 'info'
}

const statusBadge = (value: string | undefined) => {
  if (value === 'Çözüldü') return 'success'
  if (value === 'İnceleniyor') return 'warning'
  if (value === 'Kapalı') return 'dark'
  return 'secondary'
}

export default function AfterSalesSupportView({
  customers,
  owners,
  properties,
  initialRecords,
}: {
  customers: Person[]
  owners: Person[]
  properties: Property[]
  initialRecords: RecordRow[]
}) {
  const [records, setRecords] = useState<RecordRow[]>(initialRecords)
  const [photos, setPhotos] = useState<string[]>([])
  const [documents, setDocuments] = useState<string[]>([])
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [uploadingDocument, setUploadingDocument] = useState(false)
  const [sortMode, setSortMode] = useState<'oldest' | 'newest' | 'priority'>('oldest')

  const { handleSubmit, control, reset } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      customerId: '',
      ownerId: '',
      propertyId: '',
      complaintTitle: '',
      complaintText: '',
      soldAt: '',
      priority: 'Orta',
      status: 'Açık',
      internalNote: '',
    },
  })

  const uploadSingle = async (file: File, type: 'image' | 'document') => {
    const formData = new FormData()
    formData.append('files', file)
    const res = await fetch('/api/upload', { method: 'POST', body: formData })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error((json as { error?: string }).error || 'Yükleme başarısız')
    }
    const firstFile = (json as { files?: Array<{ url?: string; name?: string }> }).files?.[0]
    const url = firstFile?.url ? firstFile.url : firstFile?.name ? `/uploads/${firstFile.name}` : ''
    if (!url) throw new Error('Dosya yolu alınamadı')
    if (type === 'image') setPhotos((prev) => [...prev, url])
    else setDocuments((prev) => [...prev, url])
  }

  const onUpload = async (event: ChangeEvent<HTMLInputElement>, type: 'image' | 'document') => {
    const file = event.target.files?.[0]
    if (!file) return
    if (type === 'image') setUploadingPhoto(true)
    else setUploadingDocument(true)
    try {
      await uploadSingle(file, type)
      toast.success(type === 'image' ? 'Fotoğraf yüklendi' : 'Belge yüklendi')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Dosya yüklenemedi')
    } finally {
      if (type === 'image') setUploadingPhoto(false)
      else setUploadingDocument(false)
      event.currentTarget.value = ''
    }
  }

  const removeAt = (list: 'photo' | 'document', index: number) => {
    if (list === 'photo') setPhotos((prev) => prev.filter((_, i) => i !== index))
    else setDocuments((prev) => prev.filter((_, i) => i !== index))
  }

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await fetch('/api/after-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          complaintPhotos: photos,
          complaintDocuments: documents,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error((json as { error?: string }).error || 'Kayıt oluşturulamadı')
        return
      }
      const created = (json as { record: RecordRow }).record
      setRecords((prev) => [created, ...prev])
      reset({
        customerId: '',
        ownerId: '',
        propertyId: '',
        complaintTitle: '',
        complaintText: '',
        soldAt: '',
        priority: 'Orta',
        status: 'Açık',
        internalNote: '',
      })
      setPhotos([])
      setDocuments([])
      setSortMode('oldest')
      toast.success('Şikayet kaydı oluşturuldu')
    } catch {
      toast.error('Kaydetme sırasında hata oluştu')
    }
  }

  const displayedRecords = useMemo(() => {
    const clone = [...records]
    if (sortMode === 'oldest') {
      clone.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      return clone
    }
    if (sortMode === 'newest') {
      clone.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      return clone
    }
    clone.sort((a, b) => {
      const diff = (priorityRank[b.priority || 'Orta'] || 0) - (priorityRank[a.priority || 'Orta'] || 0)
      if (diff !== 0) return diff
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    })
    return clone
  }, [records, sortMode])

  return (
    <Row>
      <Col xl={5}>
        <Card>
          <CardHeader>
            <CardTitle as="h4" className="mb-0">
              Yeni Şikayet Kaydı
            </CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSubmit(onSubmit)}>
              <Row className="g-3">
                <Col xs={12}>
                  <label className="form-label">Müşteri (Alıcı)</label>
                  <TextFormInput
                    control={control}
                    name="customerId"
                    as="select"
                    containerClassName="mb-0"
                  >
                    <option value="">Seçiniz</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.adSoyad} ({c.telefon})
                      </option>
                    ))}
                  </TextFormInput>
                </Col>
                <Col xs={12}>
                  <label className="form-label">Malik (Satıcı)</label>
                  <TextFormInput control={control} name="ownerId" as="select" containerClassName="mb-0">
                    <option value="">Seçiniz</option>
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.adSoyad} ({o.telefon})
                      </option>
                    ))}
                  </TextFormInput>
                </Col>
                <Col xs={12}>
                  <label className="form-label">Satılan Ev / İlan (Silinenler dahil)</label>
                  <TextFormInput control={control} name="propertyId" as="select" containerClassName="mb-0">
                    <option value="">Seçiniz</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} - {[p.city, p.district].filter(Boolean).join('/')}
                        {p.deletedAt ? ' [Silinmiş ilan]' : ''}
                      </option>
                    ))}
                  </TextFormInput>
                </Col>
                <Col xs={12}>
                  <TextFormInput control={control} name="complaintTitle" label="Şikayet Başlığı" placeholder="Örn: Tesisat sorunu" />
                </Col>
                <Col xs={12}>
                  <TextAreaFormInput control={control} name="complaintText" label="Şikayet Metni" rows={4} placeholder="Detay..." />
                </Col>
                <Col md={6}>
                  <TextFormInput control={control} name="soldAt" label="Satış Tarihi" type="date" />
                </Col>
                <Col md={6}>
                  <TextFormInput control={control} name="priority" label="Aciliyet" as="select">
                    <option value="Düşük">Düşük</option>
                    <option value="Orta">Orta</option>
                    <option value="Yüksek">Yüksek</option>
                    <option value="Acil">Acil</option>
                  </TextFormInput>
                </Col>
                <Col md={6}>
                  <TextFormInput control={control} name="status" label="Durum" as="select">
                    <option value="Açık">Açık</option>
                    <option value="İnceleniyor">İnceleniyor</option>
                    <option value="Çözüldü">Çözüldü</option>
                    <option value="Kapalı">Kapalı</option>
                  </TextFormInput>
                </Col>
                <Col xs={12}>
                  <TextAreaFormInput control={control} name="internalNote" label="İç Not" rows={2} placeholder="İç ekip notu..." />
                </Col>
                <Col md={6}>
                  <label className="form-label">Fotoğraf Yükle</label>
                  <input
                    type="file"
                    accept="image/*"
                    className="form-control"
                    onChange={(e) => onUpload(e, 'image')}
                    disabled={uploadingPhoto}
                  />
                  {photos.length > 0 && (
                    <div className="small mt-2">
                      {photos.map((url, idx) => (
                        <div key={`${url}-${idx}`} className="d-flex align-items-center justify-content-between border rounded p-1 mb-1">
                          <span className="text-truncate me-2">{url.split('/').pop()}</span>
                          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeAt('photo', idx)}>
                            Sil
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </Col>
                <Col md={6}>
                  <label className="form-label">Belge Yükle</label>
                  <input
                    type="file"
                    className="form-control"
                    onChange={(e) => onUpload(e, 'document')}
                    disabled={uploadingDocument}
                  />
                  {documents.length > 0 && (
                    <div className="small mt-2">
                      {documents.map((url, idx) => (
                        <div key={`${url}-${idx}`} className="d-flex align-items-center justify-content-between border rounded p-1 mb-1">
                          <span className="text-truncate me-2">{url.split('/').pop()}</span>
                          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeAt('document', idx)}>
                            Sil
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </Col>
                <Col xs={12}>
                  <Button type="submit" variant="primary">
                    Kaydı Oluştur
                  </Button>
                </Col>
              </Row>
            </form>
          </CardBody>
        </Card>
      </Col>

      <Col xl={7}>
        <Card>
          <CardHeader>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <CardTitle as="h4" className="mb-0">
                Satış Sonrası Kayıtlar
              </CardTitle>
              <select
                className="form-select form-select-sm"
                style={{ maxWidth: 260 }}
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as 'oldest' | 'newest' | 'priority')}
              >
                <option value="oldest">Sıralama: En eski → En yeni</option>
                <option value="newest">Sıralama: En yeni → En eski</option>
                <option value="priority">Sıralama: Aciliyet öncelikli</option>
              </select>
            </div>
          </CardHeader>
          <CardBody className="p-0">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light-subtle">
                  <tr>
                    <th>Başlık</th>
                    <th>Müşteri</th>
                    <th>Malik</th>
                    <th>Ev/İlan</th>
                    <th>Aciliyet</th>
                    <th>Durum</th>
                    <th>Tarih</th>
                    <th>Detay</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center text-muted py-5">
                        Henüz kayıt yok.
                      </td>
                    </tr>
                  ) : (
                    displayedRecords.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <div className="fw-medium">{r.complaintTitle}</div>
                          <div className="small text-muted text-wrap" style={{ maxWidth: 280 }}>
                            {r.complaintText}
                          </div>
                        </td>
                        <td>{r.customer?.adSoyad ?? '—'}</td>
                        <td>{r.owner?.adSoyad ?? '—'}</td>
                        <td>
                          {r.property ? (
                            <div className="small">
                              <div>{r.property.title}</div>
                              <div className="text-muted">
                                {[r.property.city, r.property.district].filter(Boolean).join('/')} -{' '}
                                {formatMoneyTRY(r.property.price)}
                                {r.property.deletedAt ? ' [Silinmiş]' : ''}
                              </div>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <span className={`badge bg-${priorityBadge(r.priority)}-subtle text-${priorityBadge(r.priority)}`}>
                            {r.priority || 'Orta'}
                          </span>
                        </td>
                        <td>
                          <span className={`badge bg-${statusBadge(r.status)}-subtle text-${statusBadge(r.status)}`}>
                            {r.status}
                          </span>
                        </td>
                        <td>{new Date(r.createdAt).toLocaleDateString('tr-TR')}</td>
                        <td>
                          <Link href={`/panel/crm/satis-destek/${r.id}`} className="btn btn-sm btn-outline-primary">
                            Aç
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
  )
}

