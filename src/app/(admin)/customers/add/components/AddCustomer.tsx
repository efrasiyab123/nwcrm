'use client'

import DuplicatePhoneHint from '@/components/crm/DuplicatePhoneHint'
import ChoicesFormInput from '@/components/from/ChoicesFormInput'
import TextAreaFormInput from '@/components/from/TextAreaFormInput'
import TextFormInput from '@/components/from/TextFormInput'
import { yupResolver } from '@hookform/resolvers/yup'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { Controller, useForm } from 'react-hook-form'
import * as yup from 'yup'
import { useMemo, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'react-toastify'
import { TURKEY_CITIES, CITY_DISTRICTS } from '../data/cities'
import TaleplerSection from './TaleplerSection'
import CustomerTimeline from './CustomerTimeline'
import { useCustomerAddPreview } from '../context/CustomerAddPreviewContext'
import { normalizeTalep, type TalepItem } from '../types/talep'
import type { TimelineEntry } from '../types/talep'

export type CustomerInitialData = {
  id: string
  tip: string | null
  adSoyad: string
  firmaAdi: string | null
  tcNo: string | null
  vergiNo: string | null
  vergiDairesi: string | null
  durum: string | null
  telefon: string
  telefon2: string | null
  email: string
  ulke: string | null
  sehir: string | null
  ilce: string | null
  mahalle: string | null
  adres: string | null
  kaynak: string | null
  aralikMin: string | null
  aralikMax: string | null
  puan: number | null
  etiketler: string | null
  sevmez: string | null
  ozelNot: string | null
  talepler: unknown
  timeline: unknown
}

type FormValues = {
  tip: string
  adSoyad: string
  firmaAdi: string
  tcNo: string
  vergiNo: string
  vergiDairesi: string
  durum: string
  telefon: string
  telefon2: string
  email: string
  ulke: string
  sehir: string
  ilce: string
  mahalle: string
  adres: string
  kaynak: string
  aralikMin: string
  aralikMax: string
  puan: number
  etiketler: string
  sevmez: string
  ozelNot: string
}

const schema = yup.object({
  adSoyad: yup.string().required('Ad soyad giriniz'),
  email: yup.string().test('email-optional', 'Geçerli e-posta giriniz', (value) => {
    if (!value?.trim()) return true
    return yup.string().email().isValidSync(value)
  }),
  // Telefon ve e-posta zorunlu değil; eksikse yalnızca hatırlatma gösterilir.
  telefon: yup.string(),
}) as yup.ObjectSchema<FormValues>

const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, 11)

const formatPhone = (v: string) => {
  const d = onlyDigits(v)
  if (!d) return ''
  if (d.length <= 4) return d
  if (d.length <= 7) return `${d.slice(0, 4)} ${d.slice(4)}`
  if (d.length <= 9) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9, 11)}`
}

function toFormValues(d: CustomerInitialData | null): Partial<FormValues> {
  if (!d) return {}
  return {
    tip: d.tip === 'Firma' ? 'Firma' : 'Kisi',
    adSoyad: d.adSoyad ?? '',
    firmaAdi: d.firmaAdi ?? '',
    tcNo: d.tcNo ?? '',
    vergiNo: d.vergiNo ?? '',
    vergiDairesi: d.vergiDairesi ?? '',
    durum: d.durum ?? 'Aktif',
    telefon: d.telefon ?? '',
    telefon2: d.telefon2 ?? '',
    email: d.email ?? '',
    ulke: d.ulke ?? 'Türkiye',
    sehir: d.sehir ?? '',
    ilce: d.ilce ?? '',
    mahalle: d.mahalle ?? '',
    adres: d.adres ?? '',
    kaynak: d.kaynak ?? '',
    aralikMin: d.aralikMin ?? '',
    aralikMax: d.aralikMax ?? '',
    puan: d.puan ?? 0,
    etiketler: d.etiketler ?? '',
    sevmez: d.sevmez ?? '',
    ozelNot: d.ozelNot ?? '',
  }
}

const AddCustomer = ({
  editId = null,
  initialData = null,
  loadError = false,
  returnUrl = '/customers/list-view',
}: {
  editId?: string | null
  initialData?: CustomerInitialData | null
  returnUrl?: string
  loadError?: boolean
}) => {
  const router = useRouter()
  const isEdit = Boolean(initialData?.id)
  useEffect(() => {
    if (editId && loadError) {
      toast.error('Müşteri bilgisi yüklenemedi. Lütfen tekrar deneyin.')
      router.replace('/customers/list-view')
      return
    }
    if (editId && !initialData) {
      toast.error('Müşteri bulunamadı veya silinmiş olabilir.')
      router.replace('/customers/list-view')
    }
  }, [editId, initialData, loadError, router])
  const [talepler, setTalepler] = useState<TalepItem[]>(() =>
    Array.isArray(initialData?.talepler) ? initialData.talepler.filter((t): t is Record<string, unknown> => !!t && typeof t === 'object' && !Array.isArray(t)).map((t, i) => normalizeTalep(t, `existing-${i}`)) : []
  )
  const [timelineEntries, setTimelineEntries] = useState<TimelineEntry[]>(() =>
    Array.isArray(initialData?.timeline) ? (initialData!.timeline as TimelineEntry[]) : []
  )
  const { setPreview } = useCustomerAddPreview()

  const { handleSubmit, control, register, setValue, watch, setFocus } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      tip: 'Kisi',
      durum: 'Aktif',
      ulke: 'Türkiye',
      puan: 0,
      kaynak: '',
      etiketler: '',
      sevmez: '',
      ...toFormValues(initialData ?? null),
    },
  })

  const sehir = watch('sehir')
  const aralikMin = watch('aralikMin')
  const aralikMax = watch('aralikMax')
  const adSoyad = watch('adSoyad')
  const tip = watch('tip')
  const firmaAdi = watch('firmaAdi')
  const email = watch('email')
  const telefon = watch('telefon')
  const telefon2 = watch('telefon2')
  const adres = watch('adres')
  const ilce = watch('ilce')
  const mahalle = watch('mahalle')
  const kaynak = watch('kaynak')
  const puan = watch('puan')
  const etiketler = watch('etiketler')
  const sevmez = watch('sevmez')
  const ozelNot = watch('ozelNot')

  const ilceSecenekleri = useMemo(() => {
    if (!sehir) return []
    return CITY_DISTRICTS[sehir] ?? []
  }, [sehir])

  const aralikOtomatik = useMemo(() => {
    const min = aralikMin?.trim()
    const max = aralikMax?.trim()
    if (!min && !max) return ''
    if (min && max) return `${min}-${max}`
    return min || max || ''
  }, [aralikMin, aralikMax])

  useEffect(() => {
    setPreview({
      adSoyad,
      tip,
      firmaAdi,
      email,
      telefon,
      telefon2,
      adres,
      sehir,
      ilce,
      mahalle,
      kaynak,
      puan,
      etiketler,
      sevmez,
      ozelNot,
      taleplerCount: talepler.length,
      timelineCount: timelineEntries.length,
    })
  }, [adSoyad, tip, firmaAdi, email, telefon, telefon2, adres, sehir, ilce, mahalle, kaynak, puan, etiketler, sevmez, ozelNot, talepler.length, timelineEntries.length, setPreview])

  const onSubmit = async (data: FormValues) => {
    try {
      const url = isEdit ? `/api/customers/${initialData!.id}` : '/api/customers'
      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          talepler,
          timeline: timelineEntries,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error((json as { error?: string }).error || (isEdit ? 'Müşteri güncellenemedi.' : 'Müşteri kaydedilemedi.'))
        return
      }
      toast.success(isEdit ? 'Müşteri güncellendi.' : 'Müşteri kaydedildi.')
      const missing = [!data.telefon?.trim() && 'telefon', !data.email?.trim() && 'e-posta'].filter(Boolean)
      if (missing.length) toast.warning(`Hatırlatma: ${missing.join(' ve ')} girilmedi. Müşteri kartından sonradan ekleyebilirsiniz.`)
      router.push(returnUrl)
      router.refresh()
    } catch {
      toast.error('Kaydetme sırasında hata oluştu.')
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit, (errors) => {
        const firstErrorField = Object.keys(errors)[0] as keyof FormValues | undefined
        if (!firstErrorField) return
        setFocus(firstErrorField, { shouldSelect: true })
        const el = document.querySelector(`[name="${firstErrorField}"]`) as HTMLElement | null
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })}
    >
      <input type="hidden" {...register('tip')} />
      <input type="hidden" {...register('durum')} />
      <input type="hidden" {...register('sehir')} />
      <Card>
        <CardHeader>
          <CardTitle as="h4">{isEdit ? 'Müşteriyi Düzenle / Yeni Talep Ekle' : 'Yeni Müşteri'}</CardTitle>
        </CardHeader>
        <CardBody>
          <Row className="g-3">
            <Col lg={4}>
              <label className="form-label">Tip</label>
              <ChoicesFormInput
                key={isEdit ? `tip-${initialData?.id}` : 'tip-new'}
                className="form-control"
                data-choices
                data-placeholder="Tip seçiniz"
                defaultValue={initialData?.tip === 'Firma' ? 'Firma' : 'Kisi'}
                onChange={(v) => setValue('tip', v, { shouldDirty: true })}
              >
                <option value="Kisi">Kişi</option>
                <option value="Firma">Firma</option>
              </ChoicesFormInput>
            </Col>
            <Col lg={4}>
              <TextFormInput control={control} name="adSoyad" label="Ad Soyad" placeholder="Ad Soyad" />
            </Col>
            <Col lg={4}>
              <TextFormInput control={control} name="firmaAdi" label="Firma Adı" placeholder="Firma Adı" />
            </Col>

            <Col lg={3}>
              <TextFormInput control={control} name="tcNo" label="TC No" placeholder="TC Kimlik No" />
            </Col>
            <Col lg={3}>
              <TextFormInput control={control} name="vergiNo" label="Vergi No" placeholder="Vergi No" />
            </Col>
            <Col lg={3}>
              <TextFormInput control={control} name="vergiDairesi" label="Vergi Dairesi" placeholder="Vergi Dairesi" />
            </Col>
            <Col lg={3}>
              <label className="form-label">Durum</label>
              <ChoicesFormInput
                key={isEdit ? `durum-${initialData?.id}` : 'durum-new'}
                className="form-control"
                data-choices
                data-placeholder="Durum"
                defaultValue={initialData?.durum ?? 'Aktif'}
                onChange={(v) => setValue('durum', v, { shouldDirty: true })}
              >
                <option value="Aktif">Aktif</option>
                <option value="Pasif">Pasif</option>
                <option value="Beklemede">Beklemede</option>
              </ChoicesFormInput>
            </Col>

            <Col lg={4}>
              <Controller
                name="telefon"
                control={control}
                render={({ field, fieldState }) => (
                  <div>
                    <label className="form-label">Telefon</label>
                    <input
                      className={`form-control ${fieldState.error ? 'is-invalid' : ''}`}
                      value={field.value || ''}
                      onChange={(e) => field.onChange(formatPhone(e.target.value))}
                      onBlur={field.onBlur}
                      placeholder="05xx xxx xx xx"
                      inputMode="numeric"
                    />
                    {fieldState.error?.message && <div className="invalid-feedback">{fieldState.error.message}</div>}
                    {!field.value?.trim() && <div className="form-text text-warning">Telefon girilmedi. Kayıt yapılır; sonradan eklemeyi unutmayın.</div>}
                    <DuplicatePhoneHint phone={field.value || ''} exceptId={editId} />
                  </div>
                )}
              />
            </Col>
            <Col lg={4}>
              <Controller
                name="telefon2"
                control={control}
                render={({ field }) => (
                  <div>
                    <label className="form-label">Telefon 2</label>
                    <input
                      className="form-control"
                      value={field.value || ''}
                      onChange={(e) => field.onChange(formatPhone(e.target.value))}
                      onBlur={field.onBlur}
                      placeholder="İkinci telefon"
                      inputMode="numeric"
                    />
                  </div>
                )}
              />
            </Col>
            <Col lg={4}>
              <TextFormInput control={control} name="email" label="E-posta" placeholder="ornek@email.com" />
              {!email?.trim() && <div className="form-text text-warning">E-posta girilmedi. Kayıt yapılır; sonradan ekleyebilirsiniz.</div>}
            </Col>

            <Col lg={3}>
              <TextFormInput control={control} name="ulke" label="Ülke" placeholder="Ülke" />
            </Col>
            <Col lg={3}>
              <label className="form-label">Şehir</label>
              <ChoicesFormInput
                className="form-control"
                data-choices
                data-placeholder="Seçiniz"
                defaultValue={initialData?.sehir ?? ''}
                key={isEdit ? `sehir-${initialData?.id}` : 'sehir-new'}
                onChange={(v) => {
                  setValue('sehir', v, { shouldDirty: true })
                  setValue('ilce', '', { shouldDirty: true })
                }}
              >
                <option value="">Seçiniz</option>
                {TURKEY_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </ChoicesFormInput>
            </Col>
            <Col lg={3}>
              <label className="form-label">İlçe</label>
              <select
                className="form-select"
                value={ilce ?? ''}
                onChange={(e) => setValue('ilce', e.target.value, { shouldDirty: true })}
                disabled={!sehir}
                aria-label="İlçe seçiniz"
              >
                <option value="">{sehir ? 'İlçe seçiniz' : 'Önce şehir seç'}</option>
                {ilceSecenekleri.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Col>
            <Col lg={3}>
              <div className="mb-3">
                <TextFormInput
                  control={control}
                  name="mahalle"
                  label="Mahalle"
                  placeholder="Mahalle seç / yaz"
                />
                <p className="text-muted small mb-0 mt-1">
                  Mahalle önerileri, seçtiğiniz şehir/ilçeye göre sistemdeki kayıtlı mahallelerden otomatik gelir.
                </p>
              </div>
            </Col>

            <Col lg={12}>
              <TextAreaFormInput
                control={control}
                name="adres"
                label="Adres"
                rows={3}
                placeholder="Tam adres"
              />
            </Col>

            <Col lg={12}>
              <hr className="my-3" />
              <h6 className="text-muted mb-2">Kaynak</h6>
            </Col>
            <Col lg={12}>
              <TextFormInput
                control={control}
                name="kaynak"
                label=""
                placeholder="Örn: Instagram, Referans, İlan"
              />
            </Col>

          

            <Col lg={12}>
              <hr className="my-3" />
              <h6 className="text-muted mb-2">Puan ve etiketler</h6>
            </Col>
            <Col lg={4}>
              <TextFormInput
                control={control}
                name="puan"
                label="Puan (0-10)"
                type="number"
                placeholder="0"
              />
            </Col>
            <Col lg={8}>
              <TextFormInput
                control={control}
                name="etiketler"
                label="Etiketler (virgüllü)"
                placeholder="Örn: sıcak, yatırımcı, acil"
              />
            </Col>

            <Col lg={12}>
              <hr className="my-3" />
              <h6 className="text-muted mb-2">Sevmez (istemez)</h6>
            </Col>
            <Col lg={12}>
              <TextFormInput
                control={control}
                name="sevmez"
                label=""
                placeholder="Örn: zemin kat, kuzey cephe"
              />
            </Col>

            <Col lg={12}>
              <hr className="my-3" />
              <h6 className="text-muted mb-2">Özel not</h6>
            </Col>
            <Col lg={12}>
              <TextAreaFormInput
                control={control}
                name="ozelNot"
                label=""
                rows={4}
                placeholder="Serbest not..."
              />
              <p className="text-muted small mb-0 mt-1">
                Not serbest metin; akıllı eşleşme kriterleri taleplerde yapısal tutulur.
              </p>
            </Col>
          </Row>
        </CardBody>
      </Card>

      <TaleplerSection talepler={talepler} onChange={setTalepler} />
      <CustomerTimeline entries={timelineEntries} onChange={setTimelineEntries} />

      <div className="mb-3 rounded mt-3">
        <Row className="justify-content-start g-2">
          <Col lg={2}>
            <Button variant="success" type="submit" className="w-100">
              {isEdit ? 'Güncelle' : 'Kaydet'}
            </Button>
          </Col>
          <Col lg={2}>
            <a href={returnUrl} className="btn btn-outline-secondary w-100">İptal</a>
          </Col>
        </Row>
      </div>
    </form>
  )
}

export default AddCustomer
