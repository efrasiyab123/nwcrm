'use client'
import TextAreaFormInput from '@/components/from/TextAreaFormInput'
import TextFormInput from '@/components/from/TextFormInput'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { yupResolver } from '@hookform/resolvers/yup'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Form, Row } from 'react-bootstrap'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'
import { toast } from 'react-toastify'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { orderedPropertyImages } from '@/lib/property-media'
import QuickPropertyOwner from './QuickPropertyOwner'
import PropertyImageUpload from './PropertyImageUpload'
import PropertyPromoVideoUpload from './PropertyPromoVideoUpload'
import PropertyFloorPlanUpload from './PropertyFloorPlanUpload'
import PropertyDetailFields from './PropertyDetailFields'
import PropertyDocumentsUpload, { type PropertyDocumentItem } from './PropertyDocumentsUpload'
import { HEATING_TYPES, LISTING_KINDS, PROPERTY_CATEGORIES, ROOM_OPTIONS, canonicalListingKind, canonicalPropertyType, categoryOf, roomCount } from '@/lib/property-taxonomy'

/** Web sitesindeki "Yakında neler var?" bölümü için sabit yer listesi. */
const NEARBY_PLACES = ['Okul', 'Hastane', 'Market', 'AVM', 'Toplu taşıma', 'Cami', 'Park', 'Üniversite'] as const
import PropertyFieldInspectionBand from '../../details/components/PropertyFieldInspectionBand'
import { reverseGeocode as nominatimReverse, searchAddress as nominatimSearch, parseAddressToForm } from '@/lib/nominatim'
import { parseExtraImageUrlRefs } from '@/lib/mediaRef'

const PropertyMapOSM = dynamic(() => import('./PropertyMapOSM'), { ssr: false })

export type PropertyForForm = {
  id: string
  title: string
  description: string | null
  agentComment: string | null
  publishOnWebsite: boolean
  zipCode: string | null
  type: string
  propertyType: string
  status: string
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  sqftGross: number | null
  sqftNet?: number | null
  rooms?: string | null
  documents?: { title: string; url: string }[]
  floor: number | null
  buildingAge: number | null
  totalFloors: number | null
  heating: string | null
  facade: string | null
  country: string | null
  city: string | null
  district: string | null
  neighborhood: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  ownerCustomerId?: string | null
  ownerName: string | null
  ownerPhone: string | null
  ownerEmail: string | null
  deedStatus: string | null
  legalNotes: string | null
  commissionRate: number | null
  commissionAmount: number | null
  financialNote: string | null
  currency: string
  mainimage: string | null
  promoVideo: string | null
  extra: Record<string, unknown> | null
  images: { id: string; url: string }[]
}

type FormValues = {
  name: string
  description: string
  agentComment?: string
  publishOnWebsite?: boolean
  zipCode: string
  propertyType?: string
  type?: string
  status?: string
  price?: number | null
  bedrooms?: number | null
  bathrooms?: number | null
  sqftGross?: number | null
  sqftNet?: number | null
  rooms?: string
  floor?: number | null
  buildingAge?: number | null
  totalFloors?: number | null
  heating?: string
  facade?: string
  country?: string
  city?: string
  district?: string
  neighborhood?: string
  address?: string
  latitude?: number | null
  longitude?: number | null
  ownerName?: string
  ownerPhone?: string
  ownerEmail?: string
  deedStatus?: string
  legalNotes?: string
  commissionRate?: number | null
  commissionAmount?: number | null
  financialNote?: string
  currency?: string
  adaNo?: string
  parselNo?: string
  paftaNo?: string
  authorityStatus?: string
  authorityEndDate?: string
  contractType?: string
  authorityDocumentNo?: string
  acquisitionDate?: string
  deedPrice?: string
  ownershipStatus?: string
  parcelLink?: string
  zoningLink?: string
  gmapsLink?: string
  /** 360° / 3D sanal tur bağlantısı (Matterport, Kuula vb.) — web sitesinde gösterilir */
  virtualTourUrl?: string
  /** Yakın yerlere uzaklıklar, ör. { Okul: '700 m' } — web sitesinde gösterilir */
  nearbyDistances?: Record<string, string>
  declaration?: boolean
  rayicValue?: string
  taxDebt?: string
  permitStatus?: string
  energyCertificateNo?: string
  energyClass?: string
  energyDate?: string
  energyIssuer?: string
  contractorNotes?: string
  tenantMoveIn?: string
  tenantName?: string
  tenantPhone?: string
  tenantRent?: string
  tenantContractStart?: string
  tenantContractEnd?: string
  tenantDeposit?: string
  tenantNote?: string
  mortgageAmount?: string
  lienAmount?: string
  lienCreditor?: string
  lienFileNo?: string
  lienDetails?: string
  duesDebt?: string
  valuationStatus?: string
  valuationAmount?: string
  featuresFacade?: string[]
  featuresView?: string[]
  featuresInterior?: string[]
  featuresAccessibility?: string[]
  featuresExterior?: string[]
  featuresNeighborhood?: string[]
  featuresRestrictions?: string[]
  featuresLand?: string[]
  featuresIndustrial?: string[]
  // Stored in `extra`: details that only some property kinds have.
  wcCount?: string
  balconyCount?: string
  furnished?: string
  usageStatus?: string
  inSite?: string
  siteName?: string
  dues?: string
  creditEligible?: string
  swapAllowed?: string
  zoningStatus?: string
  landDeedStatus?: string
  kaks?: string
  taks?: string
  gabari?: string
  roadFrontage?: string
  pricePerSqm?: string
  katKarsiligi?: string
  frontageWidth?: string
  ceilingHeight?: string
  storageArea?: string
  sectionCount?: string
  monthlyRentIncome?: string
  transferFee?: string
  roomCapacity?: string
  tourismLicense?: string
  closedArea?: string
  openArea?: string
  powerKva?: string
  floorLoad?: string
  coverPhotoName?: string
  extra?: Record<string, unknown>
}

function toImageFilename(url: string): string {
  const value = (url || '').trim()
  if (!value) return ''
  const noQuery = value.split('?')[0].split('#')[0]
  if (noQuery.startsWith('/')) return noQuery.split('/').pop() ?? noQuery
  return noQuery
}

/** A stored value the list does not contain stays selectable, so saving never changes it silently. */
function legacyOption(value: string | undefined | null, known: readonly string[]) {
  return value && !known.includes(value) ? <option value={value}>{value}</option> : null
}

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

type PropertyAddProps = {
  onPreviewChange?: (values: FormValues & { imageUrls: string[] }) => void
  initialData?: PropertyForForm | null
  propertyId?: string | null
  latestInspection?: InspectionSummary
  /** Property a customer offered us that this new listing is created from ("İlana çevir"). */
  sourceOfferId?: string | null
}

const PropertyAdd = ({ onPreviewChange, initialData, propertyId, latestInspection = null, sourceOfferId = null }: PropertyAddProps) => {
  const router = useRouter()
  const { data: session } = useSession()
  const [draftAvailable, setDraftAvailable] = useState(false)
  const [draftRestored, setDraftRestored] = useState(false)
  const draftKey = session?.user?.id ? `nwcrm:property-draft:${session.user.id}` : ''
  const isEdit = Boolean(propertyId && initialData)
  const toId = (value: string) => value.replace(/\s+/g, '-').replace(/[^A-Za-z0-9_-]/g, '')
  const [mapPosition, setMapPosition] = useState<{ lat: number; lng: number } | null>(null)
  const [addressQuery, setAddressQuery] = useState('')
  const [imageUrls, setImageUrls] = useState<string[]>(() => {
    const fromDb = initialData?.images?.length ? initialData.images.map((i) => toImageFilename(i.url)).filter(Boolean) : []
    const fromExtra = parseExtraImageUrlRefs(initialData?.extra)
      .map((x) => toImageFilename(x))
      .filter(Boolean)
    const seen = new Set<string>()
    const out: string[] = []
    for (const u of orderedPropertyImages(
      fromDb.map((url) => ({ url })),
      { imageUrls: fromExtra },
      initialData?.mainimage,
    )) {
      if (!u || seen.has(u)) continue
      seen.add(u)
      out.push(u)
    }
    return out
  })
  const [coverFileName, setCoverFileName] = useState<string | null>(() => (initialData?.mainimage ? toImageFilename(initialData.mainimage) : null))
  const [promoVideo, setPromoVideo] = useState<string | null>(() => initialData?.promoVideo || null)
  const [floorPlan, setFloorPlan] = useState<string | null>(() => {
    const v = (initialData?.extra as Record<string, unknown> | null | undefined)?.floorPlan
    return typeof v === 'string' && v.trim() ? v : null
  })
  const [ownerCustomerId, setOwnerCustomerId] = useState<string | null>(initialData?.ownerCustomerId || null)
  const [documents, setDocuments] = useState<PropertyDocumentItem[]>(() => (initialData?.documents ?? []).map((d) => ({ title: d.title, url: d.url })))
  const [documentsUploading, setDocumentsUploading] = useState(false)
  const [mapLoading, setMapLoading] = useState(false)

  // ✅ "Seçince detay aç" mantığı için küçük state'ler
  // (Şimdilik sadece UI; backend'e bağlayınca bu alanları form submit'e dahil edeceğiz.)
  const [hasEnergyCert, setHasEnergyCert] = useState<'Yok' | 'Var'>('Yok')
  const [tenantStatus, setTenantStatus] = useState<'Bos' | 'Kiracili'>('Bos')
  const [hasLien, setHasLien] = useState<'Yok' | 'Var'>('Yok') // haciz
  const [requestFieldInspectionAfterSave, setRequestFieldInspectionAfterSave] = useState(false)

  const yesNoOptions = useMemo(() => ['Yok', 'Var'] as const, [])

  const messageSchema: yup.ObjectSchema<FormValues> = yup.object({
    name: yup.string().required('İlan başlığı girin'),
    description: yup.string().required('Açıklama girin'),
    zipCode: yup.string().default(''),
  }) as yup.ObjectSchema<FormValues>

  const defaultValuesFromData = useMemo((): Partial<FormValues> => {
    if (!initialData) {
      return { status: 'Active', type: 'Satilik', propertyType: 'Daire', currency: 'TRY', publishOnWebsite: true }
    }
    const extra = (initialData.extra ?? {}) as Record<string, unknown>
    return {
      ...extra,
      name: initialData.title,
      description: initialData.description ?? '',
      agentComment: initialData.agentComment ?? '',
      publishOnWebsite: initialData.publishOnWebsite !== false,
      zipCode: initialData.zipCode ?? '',
      propertyType: canonicalPropertyType(initialData.propertyType) || 'Daire',
      type: canonicalListingKind(initialData.type),
      status: initialData.status ?? 'Active',
      price: initialData.price,
      bedrooms: initialData.bedrooms,
      bathrooms: initialData.bathrooms,
      sqftGross: initialData.sqftGross,
      sqftNet: initialData.sqftNet ?? null,
      rooms: initialData.rooms ?? '',
      floor: initialData.floor,
      buildingAge: initialData.buildingAge,
      totalFloors: initialData.totalFloors,
      heating: initialData.heating ?? undefined,
      facade: initialData.facade ?? undefined,
      country: initialData.country ?? undefined,
      city: initialData.city ?? undefined,
      district: initialData.district ?? undefined,
      neighborhood: initialData.neighborhood ?? undefined,
      address: initialData.address ?? undefined,
      latitude: initialData.latitude,
      longitude: initialData.longitude,
      ownerName: initialData.ownerName ?? undefined,
      ownerPhone: initialData.ownerPhone ?? undefined,
      ownerEmail: initialData.ownerEmail ?? undefined,
      deedStatus: initialData.deedStatus ?? undefined,
      legalNotes: initialData.legalNotes ?? undefined,
      commissionRate: initialData.commissionRate,
      commissionAmount: initialData.commissionAmount,
      financialNote: initialData.financialNote ?? undefined,
      currency: initialData.currency ?? 'TRY',
    }
  }, [initialData])

  const {
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    register,
    getValues,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: yupResolver(messageSchema),
    defaultValues: defaultValuesFromData,
  })

  const [photosUploading, setPhotosUploading] = useState(false)
  const watchedType = watch('propertyType')
  const category = categoryOf(watchedType)
  // Land has no rooms, floors or heating; those inputs are hidden for it.
  const isBuilding = category !== 'Arsa'
  const preview = watch()
  useEffect(() => { if (!isEdit && draftKey) setDraftAvailable(!!sessionStorage.getItem(draftKey)) }, [draftKey, isEdit])
  const saveDraft = () => {
    if (!draftKey) return
    try { sessionStorage.setItem(draftKey, JSON.stringify({ values: getValues(), imageUrls, coverFileName, promoVideo, floorPlan, ownerCustomerId, mapPosition, hasLien, tenantStatus, hasEnergyCert, documents })); setDraftAvailable(true); toast.success('Taslak bu tarayıcı sekmesinde saklandı.') } catch { toast.error('Taslak saklanamadı.') }
  }
  const restoreDraft = () => {
    try { const d = JSON.parse(sessionStorage.getItem(draftKey) || '{}'); if (!d.values) return; reset(d.values); setImageUrls(d.imageUrls || []); setCoverFileName(d.coverFileName || null); setPromoVideo(d.promoVideo || null); setFloorPlan(d.floorPlan || null); setOwnerCustomerId(d.ownerCustomerId || null); setDocuments(Array.isArray(d.documents) ? d.documents : []); setMapPosition(d.mapPosition || null); setHasLien(d.hasLien === 'Var' ? 'Var' : 'Yok'); setTenantStatus(d.tenantStatus === 'Kiracili' ? 'Kiracili' : 'Bos'); setHasEnergyCert(d.hasEnergyCert === 'Var' ? 'Var' : 'Yok'); setDraftRestored(true) } catch { toast.error('Taslak açılamadı.') }
  }
  const mapCenter = mapPosition ?? { lat: 37.8746, lng: 32.4932 } // Konya; taleplerin varsayılan şehriyle aynı

  // Önizleme kartı için sadece gerekli alanlar değişince parent'ı güncelle (preview objesi her render'da yeni referans olduğu için doğrudan bağımlılık kullanılmaz)
  useEffect(() => {
    if (!onPreviewChange) return
    onPreviewChange({ ...preview, coverPhotoName: coverFileName ?? imageUrls[0], imageUrls })
  }, [
    onPreviewChange,
    preview.name,
    preview.propertyType,
    preview.status,
    preview.price,
    preview.bedrooms,
    preview.bathrooms,
    preview.sqftGross,
    preview.floor,
    preview.address,
    preview.city,
    preview.district,
    preview.neighborhood,
    preview.currency,
    preview.type,
    coverFileName,
    imageUrls,
  ])

  const roomsValue = watch('rooms')
  useEffect(() => {
    if (roomsValue) setValue('bedrooms', roomCount(roomsValue), { shouldDirty: true })
  }, [roomsValue, setValue])

  useEffect(() => {
    setValue('coverPhotoName', coverFileName ?? undefined, { shouldDirty: true })
  }, [coverFileName, setValue])

  useEffect(() => {
    if (!initialData) return
    const extra = (initialData.extra ?? {}) as Record<string, unknown>
    if (extra.tenantStatus === 'Kiracili') setTenantStatus('Kiracili')
    if (extra.hasEnergyCert === 'Var') setHasEnergyCert('Var')
    if (extra.hasLien === 'Var') setHasLien('Var')
    if (initialData.address) setAddressQuery(initialData.address)
    if (initialData.latitude != null && initialData.longitude != null) {
      setMapPosition({ lat: initialData.latitude, lng: initialData.longitude })
    }
  }, [initialData])

  const applyAddressToForm = (address: string, city?: string, district?: string, neighborhood?: string, country?: string) => {
    setValue('address', address, { shouldDirty: true })
    if (address) setAddressQuery(address)
    if (city) {
      // A new map point replaces the whole location, so an old district/neighbourhood must not linger.
      setValue('city', city, { shouldDirty: true })
      setValue('district', district ?? '', { shouldDirty: true })
      setValue('neighborhood', neighborhood ?? '', { shouldDirty: true })
    } else {
      if (district) setValue('district', district, { shouldDirty: true })
      if (neighborhood) setValue('neighborhood', neighborhood, { shouldDirty: true })
    }
    if (country) setValue('country', country, { shouldDirty: true })
  }

  const reverseGeocode = async (lat: number, lng: number) => {
    setMapLoading(true)
    try {
      const result = await nominatimReverse(lat, lng)
      if (!result) return
      const parsed = parseAddressToForm(result)
      applyAddressToForm(parsed.address, parsed.city, parsed.district, parsed.neighborhood, parsed.country)
    } catch {
      toast.error('Adres bilgisi alınamadı.')
    } finally {
      setMapLoading(false)
    }
  }

  const geocodeAddress = async (query: string) => {
    if (!query.trim()) return
    setMapLoading(true)
    try {
      const results = await nominatimSearch(query)
      if (!results?.length) {
        toast.error('Adres bulunamadı. Lütfen daha açık bir adres deneyin.')
        return
      }
      const first = results[0]
      const lat = parseFloat(first.lat)
      const lng = parseFloat(first.lon)
      setMapPosition({ lat, lng })
      setValue('latitude', lat, { shouldDirty: true })
      setValue('longitude', lng, { shouldDirty: true })
      if (first.display_name) {
        const parsed = parseAddressToForm({ display_name: first.display_name, address: first.address })
        applyAddressToForm(parsed.address, parsed.city, parsed.district, parsed.neighborhood, parsed.country)
      }
    } catch {
      toast.error('Adres aranırken hata oluştu.')
    } finally {
      setMapLoading(false)
    }
  }

  return (
    <>
      <form
        onSubmit={handleSubmit(async (values) => {
          try {
            const {
              name,
              description,
              agentComment,
              publishOnWebsite,
              zipCode,
              propertyType,
              type,
              status,
              price,
              bedrooms,
              bathrooms,
              sqftGross,
              sqftNet,
              rooms,
              floor,
              buildingAge,
              totalFloors,
              heating,
              facade,
              country,
              city,
              district,
              neighborhood,
              address,
              latitude,
              longitude,
              ownerName,
              ownerPhone,
              ownerEmail,
              deedStatus,
              legalNotes,
              commissionRate,
              commissionAmount,
              financialNote,
              currency,
              coverPhotoName,
              ...rest
            } = values

            const imageUrlList = imageUrls.filter((u) => u && toImageFilename(u))
            const coverName = coverFileName ? toImageFilename(coverFileName) : (imageUrlList[0] ?? null)

            const payload = {
              name,
              description,
              agentComment: agentComment?.trim() || null,
              publishOnWebsite: publishOnWebsite !== false,
              zipCode,
              propertyType,
              type,
              status,
              price,
              bedrooms,
              bathrooms,
              sqftGross,
              sqftNet,
              rooms,
              floor,
              buildingAge,
              totalFloors,
              heating,
              facade,
              country,
              city,
              district,
              neighborhood,
              address: address || addressQuery || undefined,
              latitude,
              longitude,
              ownerName,
              ownerPhone,
              ownerEmail,
              deedStatus,
              legalNotes,
              commissionRate,
              commissionAmount,
              financialNote,
              currency,
              coverPhotoName: coverName,
              imageUrls: imageUrlList,
              promoVideo: promoVideo || null,
              ownerCustomerId,
              documents,
              ...(!isEdit && sourceOfferId ? { sourceOfferId } : {}),
              extra: {
                ...rest,
                coverPhotoName: coverName,
                floorPlan: floorPlan || null,
                tenantStatus,
                hasEnergyCert,
                hasLien,
                addressQuery,
              },
            }

            const url = isEdit && propertyId ? `/api/properties/${propertyId}` : '/api/properties'
            const method = isEdit && propertyId ? 'PUT' : 'POST'
            const res = await fetch(url, {
              method,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            })

            if (!res.ok) {
              const data = await res.json().catch(() => ({}))
              const msg = (data as any).error || (isEdit ? 'İlan güncellenemedi.' : 'İlan kaydedilemedi.')
              toast.error(msg)
              return
            }

            if (isEdit && propertyId) {
              toast.success('İlan güncellendi.')
              router.push(`/property/details/${propertyId}?r=${Date.now()}`)
              router.refresh()
            } else {
              const data = (await res.json().catch(() => ({}))) as { property?: { id?: string } }
              const newId = data?.property?.id
              if (requestFieldInspectionAfterSave && newId) {
                try {
                  const inspRes = await fetch('/api/field-inspections', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ propertyId: newId }),
                  })
                  const inspData = await inspRes.json().catch(() => ({}))
                  if (!inspRes.ok) throw new Error((inspData as { error?: string }).error)
                  toast.success('İlan oluşturuldu. Saha kontrolü talebi de oluşturuldu.')
                } catch (e) {
                  toast.success('İlan oluşturuldu.')
                  toast.warning('Saha kontrolü talebi oluşturulamadı: ' + (e instanceof Error ? e.message : ''))
                }
              } else {
                toast.success('İlan başarıyla oluşturuldu.')
              }
              if (draftKey) sessionStorage.removeItem(draftKey)
              if (newId) {
                router.push(requestFieldInspectionAfterSave ? '/panel/saha/kontrol' : `/property/details/${newId}?view=internal&r=${Date.now()}#uygun-musteriler`)
                router.refresh()
              } else {
                reset()
                setImageUrls([])
                setCoverFileName(null)
                setPromoVideo(null)
                setFloorPlan(null)
                setOwnerCustomerId(null)
                setDocuments([])
              }
            }
          } catch (err) {
            console.error(err)
            toast.error('Beklenmeyen bir hata oluştu.')
          }
        })}>
        <input type="hidden" {...register('status')} />
        <input type="hidden" {...register('price')} />
        <input type="hidden" {...register('address')} />
        <input type="hidden" {...register('latitude')} />
        <input type="hidden" {...register('longitude')} />
        <input type="hidden" {...register('coverPhotoName')} />

        <div className="border rounded p-3 mb-3"><div className="d-flex flex-wrap gap-2 mb-2">{[['listing-general','1. Temel Bilgiler'],['listing-location','2. Konum'],['listing-photos','3. Fotoğraflar'],['listing-owner','4. Mülk Sahibi'],['listing-review','5. Yayın Kontrolü']].map(([id,label])=><a className="btn btn-sm btn-outline-primary" key={id} href={`#${id}`}>{label}</a>)}</div>{!isEdit && <div className="d-flex gap-2"><Button type="button" size="sm" variant="outline-secondary" onClick={saveDraft}>Taslağı Sakla</Button>{draftAvailable && !draftRestored && <Button type="button" size="sm" variant="outline-primary" onClick={restoreDraft}>Kayıtlı Taslağı Aç</Button>}</div>}</div>
        <div id="listing-photos" />
        <PropertyImageUpload
          onUploadingChange={setPhotosUploading}
          title="Fotoğraf Yükle"
          imageUrls={imageUrls}
          onImageUrlsChange={setImageUrls}
          coverPhotoName={coverFileName}
          onCoverSelect={setCoverFileName}
        />

        <PropertyPromoVideoUpload promoVideo={promoVideo} onPromoVideoChange={setPromoVideo} />

        <PropertyFloorPlanUpload floorPlan={floorPlan} onFloorPlanChange={setFloorPlan} />

        <Card className="mt-3">
          <CardHeader>
            <CardTitle as="h4">360° Sanal Tur ve Yakın Çevre</CardTitle>
          </CardHeader>
          <CardBody>
            <label htmlFor="virtual-tour" className="form-label">
              360° / 3D sanal tur bağlantısı
            </label>
            <input
              id="virtual-tour"
              type="url"
              className="form-control"
              placeholder="https://my.matterport.com/show/?m=… veya https://kuula.co/share/…"
              {...register('virtualTourUrl')}
            />
            <small className="text-muted d-block mb-3">Boş bırakılırsa web sitesinde kapak fotoğrafıyla &quot;360° tur hazırlanıyor&quot; yazar.</small>
            <div className="form-label">Yakın yerlere uzaklıklar</div>
            <Row className="g-2">
              {NEARBY_PLACES.map((place) => (
                <Col md={6} lg={3} key={place}>
                  <div className="input-group input-group-sm">
                    <span className="input-group-text" style={{ minWidth: 118 }}>
                      {place}
                    </span>
                    <input className="form-control" placeholder="ör. 700 m" maxLength={20} {...register(`nearbyDistances.${place}` as const)} />
                  </div>
                </Col>
              ))}
            </Row>
            <small className="text-muted">Doldurulanlar web sitesindeki ilan sayfasında &quot;Yakında neler var?&quot; bölümünde gösterilir.</small>
          </CardBody>
        </Card>

        <Card className="mb-3">
          <CardHeader className="py-2">
            <CardTitle as="h6" className="mb-0">
              Saha Kontrolü (Ekspertiz)
            </CardTitle>
          </CardHeader>
          <CardBody className="py-2">
            {propertyId ? (
              <PropertyFieldInspectionBand propertyId={propertyId} latestInspection={latestInspection ?? null} />
            ) : (
              <Form.Check
                type="checkbox"
                id="request-field-inspection"
                label="İlan kaydedildikten sonra saha kontrolü (ekspertiz) talebi oluştur"
                checked={requestFieldInspectionAfterSave}
                onChange={(e) => setRequestFieldInspectionAfterSave(e.target.checked)}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle id="listing-general" as={'h4'}>Genel Bilgiler</CardTitle>
          </CardHeader>
          <CardBody>
            <Row>
              <Col lg={6}>
                <div className="mb-3">
                  <TextFormInput control={control} name="name" placeholder="İlan Başlığını Giriniz" label="Başlık" />
                </div>
              </Col>

              <Col lg={6}>
                <label htmlFor="property-categories" className="form-label">
                  Gayrimenkul Kategorileri
                </label>
                <Form.Select id="property-categories" {...register('propertyType')}>
                  {legacyOption(watchedType, PROPERTY_CATEGORIES.flatMap((c) => c.types.map((t) => t.value)))}
                  {PROPERTY_CATEGORIES.map((category) => (
                    <optgroup key={category.key} label={category.label}>
                      {category.types.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Form.Select>
              </Col>

              <Col lg={4}>
                <label htmlFor="property-price" className="form-label">
                  Fiyat
                </label>
                <div className="input-group mb-3">
                  <span className="input-group-text fs-20 px-2 py-0">
                    <IconifyIcon icon="ri:money-dollar-circle-line" />
                  </span>
                  <Form.Select aria-label="Para birimi" style={{ maxWidth: 90 }} {...register('currency')}>
                    <option value="TRY">₺ TRY</option>
                    <option value="USD">$ USD</option>
                    <option value="EUR">€ EUR</option>
                  </Form.Select>
                  <input
                    type="text"
                    id="property-price"
                    className="form-control"
                    placeholder="Örn: 1.250.000"
                    value={typeof preview.price === 'number' && Number.isFinite(preview.price) ? preview.price.toLocaleString('tr-TR') : ''}
                    onInput={(e: any) => {
                      let value = e.target.value.replace(/\D/g, '')
                      e.target.value = value ? Number(value).toLocaleString('tr-TR') : ''
                      setValue('price', value ? Number(value) : null, { shouldDirty: true })
                    }}
                  />
                </div>
              </Col>

              <Col lg={4}>
                <label htmlFor="property-for" className="form-label">
                  İlan Türü
                </label>

                <Form.Select id="property-for" {...register('type')}>
                  {legacyOption(watch('type'), LISTING_KINDS.map((k) => k.value))}
                  {LISTING_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              {isBuilding && (
                <Col lg={3} md={6}>
                  <label htmlFor="property-rooms" className="form-label">
                    Oda + Salon
                  </label>
                  <Form.Select id="property-rooms" className="mb-3" {...register('rooms')}>
                    <option value="">Seçiniz</option>
                    {legacyOption(roomsValue, ROOM_OPTIONS)}
                    {ROOM_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Form.Select>
                </Col>
              )}
              {isBuilding && (
                <Col lg={3} md={6}>
                  <label htmlFor="property-bathroom" className="form-label">
                    Banyo
                  </label>
                  <input type="number" min={0} id="property-bathroom" className="form-control mb-3" {...register('bathrooms', { valueAsNumber: true })} />
                </Col>
              )}
              <Col lg={3} md={6}>
                <label htmlFor="property-square-foot" className="form-label">
                  {isBuilding ? 'Brüt m²' : 'Alan (m²)'}
                </label>
                <input type="number" min={0} id="property-square-foot" className="form-control mb-3" {...register('sqftGross', { valueAsNumber: true })} />
              </Col>
              {isBuilding && (
                <>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-net" className="form-label">
                      Net m²
                    </label>
                    <input type="number" min={0} id="property-net" className="form-control mb-3" {...register('sqftNet', { valueAsNumber: true })} />
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-floor" className="form-label">
                      Bulunduğu kat
                    </label>
                    <input type="number" id="property-floor" className="form-control mb-3" placeholder="Zemin: 0, bodrum: -1" {...register('floor', { valueAsNumber: true })} />
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-total-floors" className="form-label">
                      Binanın kat sayısı
                    </label>
                    <input type="number" min={0} id="property-total-floors" className="form-control mb-3" {...register('totalFloors', { valueAsNumber: true })} />
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-age" className="form-label">
                      Bina yaşı
                    </label>
                    <input type="number" min={0} id="property-age" className="form-control mb-3" placeholder="Sıfır bina: 0" {...register('buildingAge', { valueAsNumber: true })} />
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-heating" className="form-label">
                      Isıtma
                    </label>
                    <Form.Select id="property-heating" className="mb-3" {...register('heating')}>
                      <option value="">Seçiniz</option>
                      {legacyOption(watch('heating'), HEATING_TYPES)}
                      {HEATING_TYPES.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-wc" className="form-label">
                      WC sayısı
                    </label>
                    <input id="property-wc" className="form-control mb-3" inputMode="numeric" {...register('wcCount')} />
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-balcony" className="form-label">
                      Balkon sayısı
                    </label>
                    <input id="property-balcony" className="form-control mb-3" inputMode="numeric" {...register('balconyCount')} />
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-furnished" className="form-label">
                      Eşyalı
                    </label>
                    <Form.Select id="property-furnished" className="mb-3" {...register('furnished')}>
                      <option value="">Seçiniz</option>
                      <option>Evet</option>
                      <option>Hayır</option>
                      <option>Kısmen</option>
                    </Form.Select>
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-usage" className="form-label">
                      Kullanım durumu
                    </label>
                    <Form.Select id="property-usage" className="mb-3" {...register('usageStatus')}>
                      <option value="">Seçiniz</option>
                      <option>Boş</option>
                      <option>Kiracılı</option>
                      <option>Mülk sahibi oturuyor</option>
                      <option>İnşaat halinde</option>
                    </Form.Select>
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-site" className="form-label">
                      Site içinde
                    </label>
                    <Form.Select id="property-site" className="mb-3" {...register('inSite')}>
                      <option value="">Seçiniz</option>
                      <option>Evet</option>
                      <option>Hayır</option>
                    </Form.Select>
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-site-name" className="form-label">
                      Site adı
                    </label>
                    <input id="property-site-name" className="form-control mb-3" {...register('siteName')} />
                  </Col>
                  <Col lg={3} md={6}>
                    <label htmlFor="property-dues" className="form-label">
                      Aidat
                    </label>
                    <input id="property-dues" className="form-control mb-3" placeholder="Örn: 1.500 TL" {...register('dues')} />
                  </Col>
                </>
              )}
              <Col lg={3} md={6}>
                <label htmlFor="property-credit" className="form-label">
                  Krediye uygun
                </label>
                <Form.Select id="property-credit" className="mb-3" {...register('creditEligible')}>
                  <option value="">Seçiniz</option>
                  <option>Evet</option>
                  <option>Hayır</option>
                </Form.Select>
              </Col>
              <Col lg={3} md={6}>
                <label htmlFor="property-swap" className="form-label">
                  Takas
                </label>
                <Form.Select id="property-swap" className="mb-3" {...register('swapAllowed')}>
                  <option value="">Seçiniz</option>
                  <option>Evet</option>
                  <option>Hayır</option>
                </Form.Select>
              </Col>

              <Col lg={12}>
                <div className="mb-3">
                  <TextAreaFormInput
                    control={control}
                    name="description"
                    type="text"
                    label="Açıklama"
                    className="form-control"
                    id="schedule-textarea"
                    rows={3}
                    placeholder="Açıklama Yazın"
                  />
                </div>
              </Col>

              <Col lg={12}>
                <div className="mb-3">
                  <TextAreaFormInput
                    control={control}
                    name="agentComment"
                    type="text"
                    label="Emlakçı Yorumu"
                    className="form-control"
                    id="agent-comment-textarea"
                    rows={3}
                    placeholder="İç not — müşteri bu alanı görmez"
                  />
                  <div className="form-text text-muted">Sadece CRM detayında görünür; web sitesinde yayınlanmaz.</div>
                </div>
              </Col>

              <Col lg={12}>
                <Form.Check
                  type="switch"
                  id="publish-on-website"
                  className="mb-0"
                  label="Web sitesinde yayınla"
                  checked={preview.publishOnWebsite !== false}
                  onChange={(e) => setValue('publishOnWebsite', e.target.checked, { shouldDirty: true })}
                />
                <div className="form-text text-muted">Kapalıysa ilan yalnızca CRM&apos;de görünür; web sitesi listesinde çıkmaz.</div>
              </Col>
            </Row>
          </CardBody>
        </Card>

        {/* Konum ve Adres */}
        <Card>
          <CardHeader>
            <CardTitle id="listing-location" as={'h4'}>Konum ve Adres</CardTitle>
          </CardHeader>
          <CardBody>
            <Row className="g-3">
              <Col lg={12}>
                <label htmlFor="address-search" className="form-label">
                  Adres
                </label>
                <div className="d-flex gap-2">
                  <input
                    id="address-search"
                    className="form-control"
                    placeholder="Adres yazın ve Enter'a basın..."
                    value={addressQuery}
                    onChange={(e) => {
                      setAddressQuery(e.target.value)
                      setValue('address', e.target.value, { shouldDirty: true })
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        geocodeAddress(addressQuery)
                      }
                    }}
                  />
                  <Button type="button" variant="primary" onClick={() => geocodeAddress(addressQuery)}>
                    Haritada Git
                  </Button>
                </div>
              </Col>

              <Col lg={12}>
                <div className="border rounded overflow-hidden position-relative">
                  <PropertyMapOSM
                    center={mapCenter}
                    markerPosition={mapPosition}
                    height={260}
                    onMapClick={(lat, lng) => {
                      setMapPosition({ lat, lng })
                      setValue('latitude', lat, { shouldDirty: true })
                      setValue('longitude', lng, { shouldDirty: true })
                      reverseGeocode(lat, lng)
                    }}
                  />
                  {mapLoading && (
                    <div className="position-absolute top-0 start-0 end-0 p-2 bg-light border-bottom small text-muted">Adres bilgisi alınıyor...</div>
                  )}
                </div>
              </Col>

              <Col lg={4}>
                <label htmlFor="il" className="form-label">
                  İl
                </label>
                <input id="il" className="form-control" {...register('city')} />
              </Col>

              <Col lg={4}>
                <label htmlFor="ilce" className="form-label">
                  İlçe
                </label>
                <input id="ilce" className="form-control" {...register('district')} />
              </Col>

              <Col lg={4}>
                <label htmlFor="mahalle" className="form-label">
                  Mahalle
                </label>
                <input id="mahalle" className="form-control" {...register('neighborhood')} />
              </Col>

              <Col lg={4}>
                <div className="mb-0">
                  <TextFormInput control={control} name="zipCode" placeholder="Örn: 34000" label="Posta Kodu" />
                </div>
              </Col>

              <Col lg={12}>
                <div className="mt-2 text-uppercase small text-muted fw-semibold">Resmi Tapu Bilgileri</div>
              </Col>

              <Col lg={4}>
                <label htmlFor="adaNo" className="form-label">
                  Ada No
                </label>
                <input id="adaNo" className="form-control" {...register('adaNo')} />
              </Col>

              <Col lg={4}>
                <label htmlFor="parselNo" className="form-label">
                  Parsel No
                </label>
                <input id="parselNo" className="form-control" {...register('parselNo')} />
              </Col>

              <Col lg={4}>
                <label htmlFor="paftaNo" className="form-label">
                  Pafta No
                </label>
                <input id="paftaNo" className="form-control" {...register('paftaNo')} />
              </Col>
            </Row>
          </CardBody>
        </Card>

        {/* Detaylı Özellikler */}
        <PropertyDetailFields register={register} category={category} propertyType={watchedType || ''} />

        {/* Malik ve Resmi Hukuki Süreçler */}
        <Card>
          <CardHeader>
            <CardTitle id="listing-owner" as={'h4'}>Mülk Sahibi ve Resmi Hukuki Süreçler</CardTitle>
          </CardHeader>
          <CardBody>
            <Row className="g-3">
              <Col lg={8}>
                <label htmlFor="mulk-sahibi" className="form-label">
                  Mülk sahibi (müşteri kaydı)
                </label>
                <input
                  id="mulk-sahibi"
                  className="form-control"
                  placeholder="Müşteri adı yazın..."
                  {...register('ownerName', { onChange: () => setOwnerCustomerId(null) })}
                />
              </Col>

              <Col lg={4}>
                <label htmlFor="mulk-telefon" className="form-label">
                  Telefon
                </label>
                <div className="d-flex gap-2">
                  <input id="mulk-telefon" className="form-control" {...register('ownerPhone', { onChange: () => setOwnerCustomerId(null) })} />
                  <QuickPropertyOwner
                    name={watch('ownerName') || ''}
                    phone={watch('ownerPhone') || ''}
                    onSelect={(owner) => {
                      setValue('ownerName', owner.adSoyad)
                      setValue('ownerPhone', owner.telefon)
                      setValue('ownerEmail', owner.email || '')
                      setOwnerCustomerId(owner.id)
                    }}
                  />
                </div>
              </Col>

              <Col lg={6}>
                <div className="border rounded p-3 h-100">
                  <div className="fw-semibold mb-3">Yetki Durumu</div>
                  <div className="d-flex gap-3 mb-3">
                    <div className="form-check">
                      <input className="form-check-input" type="radio" id="yetkili" value="Yetkili" {...register('authorityStatus')} defaultChecked />
                      <label className="form-check-label" htmlFor="yetkili">
                        Yetkili
                      </label>
                    </div>
                    <div className="form-check">
                      <input className="form-check-input" type="radio" id="yetkisiz" value="Yetkisiz" {...register('authorityStatus')} />
                      <label className="form-check-label" htmlFor="yetkisiz">
                        Yetkisiz
                      </label>
                    </div>
                  </div>

                  <label htmlFor="yetki-bitis" className="form-label">
                    Yetki Bitiş Tarihi
                  </label>
                  <input id="yetki-bitis" className="form-control" placeholder="gg.aa.yyyy" {...register('authorityEndDate')} />

                  <div className="mt-3">
                    <label htmlFor="sozlesme-tipi" className="form-label">
                      Sözleşme Tipi
                    </label>
                    <select id="sozlesme-tipi" className="form-select" {...register('contractType')}>
                      <option>Tek Yetkili Sözleşmeli</option>
                      <option>Yetkili (Süreli)</option>
                      <option>Yetkisiz</option>
                    </select>
                    <label htmlFor="Yetki-Belgesi" className="form-label">
                      Yetki Belgesi
                    </label>
                    <input id="Numara" className="form-control" placeholder="Numara" {...register('authorityDocumentNo')} />
                  </div>
                </div>
              </Col>

              <Col lg={6}>
                <div className="border rounded p-3 h-100">
                  <div className="fw-semibold mb-3">Tapu &amp; Mülkiyet</div>
                  <Row className="g-3">
                    <Col lg={6}>
                      <label htmlFor="edinim" className="form-label">
                        Edinim/Alış Tarihi
                      </label>
                      <input id="edinim" className="form-control" placeholder="gg.aa.yyyy" {...register('acquisitionDate')} />
                    </Col>
                    <Col lg={6}>
                      <label htmlFor="tapu-bedeli" className="form-label">
                        Tapu Bedeli (Alış)
                      </label>
                      <input id="tapu-bedeli" className="form-control" placeholder="Tapuda yazan" {...register('deedPrice')} />
                    </Col>
                    <Col lg={6}>
                      <label htmlFor="mulkiyet-durum" className="form-label">
                        Mülkiyet Durumu
                      </label>
                      <select id="mulkiyet-durum" className="form-select" {...register('ownershipStatus')}>
                        <option>Satışa Hazır</option>
                        <option>Kiracı Var</option>
                        <option>Boş</option>
                      </select>
                    </Col>
                    <Col lg={6}>
                      <label htmlFor="tapu-tipi" className="form-label">
                        Tapu Tipi
                      </label>
                      <select id="tapu-tipi" className="form-select" {...register('deedStatus')}>
                        <option>Kat Mülkiyeti</option>
                        <option>Kat İrtifakı</option>
                        <option>Hisseli</option>
                      </select>
                    </Col>

                    <Col lg={12}>
                      <div className="text-danger fw-semibold mb-2">Kısıtlamalar / Şerhler</div>
                      <div className="d-flex flex-wrap gap-3">
                        {['İpotek/Haciz', 'Dava', 'Satışa Engel'].map((x) => (
                          <div className="form-check" key={x}>
                            <input
                              className="form-check-input"
                              type="checkbox"
                              id={`serh-${toId(x)}`}
                              value={x}
                              {...register('featuresRestrictions')}
                            />
                            <label className="form-check-label" htmlFor={`serh-${toId(x)}`}>
                              {x}
                            </label>
                          </div>
                        ))}
                      </div>
                      <input className="form-control mt-2" placeholder="Varsa şerh detaylarını yazın..." {...register('legalNotes')} />
                    </Col>
                  </Row>
                </div>
              </Col>

              <Col lg={6}>
                <div className="border rounded p-3 h-100">
                  <div className="fw-semibold mb-3">Entegrasyon Linkleri</div>
                  <label htmlFor="parsel-link" className="form-label">
                    Parsel Sorgu Linki (TKGM)
                  </label>
                  <input
                    id="parsel-link"
                    className="form-control mb-3"
                    placeholder="https://parselsorgu.tkgm.gov.tr/..."
                    {...register('parcelLink')}
                  />

                  <label htmlFor="imar-link" className="form-label">
                    E-İmar Durumu Linki
                  </label>
                  <input id="imar-link" className="form-control mb-3" placeholder="Belediye imar linki" {...register('zoningLink')} />

                  <label htmlFor="gmaps-link" className="form-label">
                    Google Maps Koordinat Linki
                  </label>
                  <input id="gmaps-link" className="form-control" placeholder="https://maps.google.com/..." {...register('gmapsLink')} />
                </div>
              </Col>

              <Col lg={6}>
                <div className="border rounded p-3 h-100">
                  <div className="fw-semibold mb-3">Belediye &amp; İnşaat</div>
                  <div className="form-check mb-3">
                    <input className="form-check-input" type="checkbox" id="beyan-var" {...register('declaration')} />
                    <label className="form-check-label" htmlFor="beyan-var">
                      Beyan Var
                    </label>
                  </div>

                  <Row className="g-3">
                    <Col lg={6}>
                      <label htmlFor="rayic" className="form-label">
                        Rayiç Bedel
                      </label>
                      <input id="rayic" className="form-control" {...register('rayicValue')} />
                    </Col>

                    <Col lg={6}>
                      <label htmlFor="vergi-borcu" className="form-label">
                        Vergi Borcu
                      </label>
                      <input id="vergi-borcu" className="form-control" {...register('taxDebt')} />
                    </Col>

                    <Col lg={6}>
                      <label htmlFor="ruhsat" className="form-label">
                        Ruhsat Durumu
                      </label>
                      <select id="ruhsat" className="form-select" {...register('permitStatus')}>
                        <option>Yapı Ruhsatı Var</option>
                        <option>Ruhsat Yok</option>
                        <option>Devam Ediyor</option>
                      </select>
                    </Col>

                    <Col lg={6}>
                      <label htmlFor="enerji" className="form-label">
                        Enerji Kimlik
                      </label>
                      <select
                        id="enerji"
                        className="form-select"
                        value={hasEnergyCert}
                        onChange={(e) => setHasEnergyCert((e.target.value as 'Yok' | 'Var') || 'Yok')}>
                        {yesNoOptions.map((x) => (
                          <option key={x} value={x}>
                            {x}
                          </option>
                        ))}
                      </select>
                    </Col>

                    {hasEnergyCert === 'Var' && (
                      <>
                        <Col lg={6}>
                          <label htmlFor="ekb-no" className="form-label">
                            EKB Numarası
                          </label>
                          <input id="ekb-no" className="form-control" placeholder="Örn: TR-34-XXXX-XXXX" {...register('energyCertificateNo')} />
                        </Col>
                        <Col lg={6}>
                          <label htmlFor="ekb-sinif" className="form-label">
                            Enerji Sınıfı
                          </label>
                          <select id="ekb-sinif" className="form-select" defaultValue="C" {...register('energyClass')}>
                            {['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((x) => (
                              <option key={x} value={x}>
                                {x}
                              </option>
                            ))}
                          </select>
                        </Col>
                        <Col lg={6}>
                          <label htmlFor="ekb-tarih" className="form-label">
                            Belge Tarihi
                          </label>
                          <input id="ekb-tarih" className="form-control" placeholder="gg.aa.yyyy" {...register('energyDate')} />
                        </Col>
                        <Col lg={6}>
                          <label htmlFor="ekb-duzenleyen" className="form-label">
                            Düzenleyen Kurum / Firma
                          </label>
                          <input id="ekb-duzenleyen" className="form-control" placeholder="Firma adı" {...register('energyIssuer')} />
                        </Col>
                      </>
                    )}

                    <Col lg={12}>
                      <label htmlFor="muteahhit" className="form-label">
                        Müteahhitlik Notları
                      </label>
                      <textarea
                        id="muteahhit"
                        className="form-control"
                        rows={3}
                        placeholder="Kat karşılığı sözleşme detayları vb."
                        {...register('contractorNotes')}
                      />
                    </Col>
                  </Row>
                </div>
              </Col>

              <Col lg={12}>
                <div className="border rounded p-3">
                  <div className="fw-semibold mb-2">Kiracı Durumu</div>

                  <div className="d-flex flex-wrap gap-4 align-items-center">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="radio"
                        name="kiraci"
                        id="kiraci-bos"
                        checked={tenantStatus === 'Bos'}
                        onChange={() => setTenantStatus('Bos')}
                      />
                      <label className="form-check-label" htmlFor="kiraci-bos">
                        Mülk Boş
                      </label>
                    </div>

                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="radio"
                        name="kiraci"
                        id="kiraci-var"
                        checked={tenantStatus === 'Kiracili'}
                        onChange={() => setTenantStatus('Kiracili')}
                      />
                      <label className="form-check-label" htmlFor="kiraci-var">
                        Kiracılı
                      </label>
                    </div>

                    <input
                      className="form-control"
                      style={{ maxWidth: 220 }}
                      placeholder="Kiracı giriş tarihi (gg.aa.yyyy)"
                      id="kiraci-giris"
                      {...register('tenantMoveIn')}
                      disabled={tenantStatus !== 'Kiracili'}
                    />
                  </div>

                  {tenantStatus === 'Kiracili' && (
                    <Row className="g-3 mt-2">
                      <Col lg={4}>
                        <label htmlFor="kiraci-adi" className="form-label">
                          Kiracı Adı Soyadı
                        </label>
                        <input id="kiraci-adi" className="form-control" placeholder="Ad Soyad" {...register('tenantName')} />
                      </Col>

                      <Col lg={4}>
                        <label htmlFor="kiraci-telefon" className="form-label">
                          Kiracı Telefon
                        </label>
                        <input id="kiraci-telefon" className="form-control" placeholder="05xx xxx xx xx" {...register('tenantPhone')} />
                      </Col>

                      <Col lg={4}>
                        <label htmlFor="kiraci-kira" className="form-label">
                          Aylık Kira (TL)
                        </label>
                        <input id="kiraci-kira" className="form-control" placeholder="Örn: 25.000" {...register('tenantRent')} />
                      </Col>

                      <Col lg={4}>
                        <label htmlFor="kiraci-sozlesme-bas" className="form-label">
                          Sözleşme Başlangıç
                        </label>
                        <input id="kiraci-sozlesme-bas" className="form-control" placeholder="gg.aa.yyyy" {...register('tenantContractStart')} />
                      </Col>

                      <Col lg={4}>
                        <label htmlFor="kiraci-sozlesme-bit" className="form-label">
                          Sözleşme Bitiş
                        </label>
                        <input id="kiraci-sozlesme-bit" className="form-control" placeholder="gg.aa.yyyy" {...register('tenantContractEnd')} />
                      </Col>

                      <Col lg={4}>
                        <label htmlFor="kiraci-depozito" className="form-label">
                          Depozito (TL)
                        </label>
                        <input id="kiraci-depozito" className="form-control" placeholder="Örn: 50.000" {...register('tenantDeposit')} />
                      </Col>

                      <Col lg={12}>
                        <label htmlFor="kiraci-not" className="form-label">
                          Kiracı Notu
                        </label>
                        <textarea
                          id="kiraci-not"
                          className="form-control"
                          rows={2}
                          placeholder="Tahliye süreci, ödeme düzeni vb."
                          {...register('tenantNote')}
                        />
                      </Col>
                    </Row>
                  )}
                </div>
              </Col>
            </Row>
          </CardBody>
        </Card>

        {/* Resmi Belgeler */}
        <PropertyDocumentsUpload documents={documents} onChange={setDocuments} onUploadingChange={setDocumentsUploading} />

        <Card>
          <CardHeader>
            <CardTitle as={'h4'}>Finansal Veriler</CardTitle>
          </CardHeader>
          <CardBody>
            <Row className="g-3">
              <Col lg={12}>
                <div className="fw-semibold mb-2">Şirket İçi Finans</div>
              </Col>

              <Col lg={4}>
                <label htmlFor="hizmet-bedeli" className="form-label">
                  Hizmet Bedeli (%)
                </label>
                <input id="hizmet-bedeli" className="form-control" defaultValue={2} {...register('commissionRate', { valueAsNumber: true })} />
              </Col>

              <Col lg={4}>
                <label htmlFor="harcanan-masraf" className="form-label">
                  Harcanan Masraf (TL)
                </label>
                <input id="harcanan-masraf" className="form-control" placeholder="Afiş, benzin vb." {...register('financialNote')} />
              </Col>

              <Col lg={4}>
                <label htmlFor="ekspertiz-ucret" className="form-label">
                  Ekspertiz Ücreti (Alınan)
                </label>
                <input id="ekspertiz-ucret" className="form-control" {...register('commissionAmount', { valueAsNumber: true })} />
              </Col>

              <Col lg={12}>
                <div className="fw-semibold mt-2 mb-2">Mülk Borç Durumu</div>
              </Col>

              <Col lg={4}>
                <label htmlFor="ipotek" className="form-label">
                  İpotek Tutarı
                </label>
                <input id="ipotek" className="form-control" placeholder="Yoksa boş bırakın" {...register('mortgageAmount')} />
              </Col>

              <Col lg={4}>
                <label htmlFor="haciz" className="form-label">
                  Haciz?
                </label>
                <select id="haciz" className="form-select" value={hasLien} onChange={(e) => setHasLien((e.target.value as 'Yok' | 'Var') || 'Yok')}>
                  {yesNoOptions.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </Col>

              {hasLien === 'Var' && (
                <>
                  <Col lg={4}>
                    <label htmlFor="haciz-tutar" className="form-label">
                      Haciz Tutarı (TL)
                    </label>
                    <input id="haciz-tutar" className="form-control" placeholder="Örn: 150.000" {...register('lienAmount')} />
                  </Col>

                  <Col lg={4}>
                    <label htmlFor="haciz-alacakli" className="form-label">
                      Alacaklı / Kurum
                    </label>
                    <input id="haciz-alacakli" className="form-control" placeholder="Banka / İcra Dairesi / Kişi" {...register('lienCreditor')} />
                  </Col>

                  <Col lg={4}>
                    <label htmlFor="haciz-dosya" className="form-label">
                      İcra Dosya No
                    </label>
                    <input id="haciz-dosya" className="form-control" placeholder="Örn: 2025/12345" {...register('lienFileNo')} />
                  </Col>

                  <Col lg={12}>
                    <label htmlFor="haciz-detay" className="form-label">
                      Haciz Detayı
                    </label>
                    <textarea
                      id="haciz-detay"
                      className="form-control"
                      rows={2}
                      placeholder="Tarih, karar, şerh açıklaması vb."
                      {...register('lienDetails')}
                    />
                  </Col>
                </>
              )}

              <Col lg={4}>
                <label htmlFor="aidat" className="form-label">
                  Site/Aidat Borcu
                </label>
                <input id="aidat" className="form-control" {...register('duesDebt')} />
              </Col>

              <Col lg={12}>
                <div className="fw-semibold mt-3 mb-2">Değerleme</div>
              </Col>

              <Col lg={12}>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    variant="outline-primary"
                    size="sm"
                    type="button"
                    onClick={async () => {
                      if (propertyId) {
                        try {
                          const res = await fetch('/api/field-inspections', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ propertyId }),
                          })
                          const data = (await res.json().catch(() => ({}))) as { error?: string }
                          if (!res.ok) throw new Error(data.error || 'Talep oluşturulamadı')
                          toast.success('Saha kontrolü talebi oluşturuldu. Listeye yönlendiriliyorsunuz.')
                          router.push('/panel/saha/kontrol')
                          router.refresh()
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : 'Talep oluşturulamadı')
                        }
                      } else {
                        setRequestFieldInspectionAfterSave(true)
                        toast.info(
                          "İlan kaydedildikten sonra saha kontrolü talebi oluşturulacak. Kaydet'e tıklayın; ardından saha kontrol listesine yönlendirileceksiniz.",
                        )
                      }
                    }}
                    disabled={isSubmitting || photosUploading}>
                    Ev / Saha Eksper Çekimi İste
                  </Button>
                  <Button variant="outline-warning" size="sm" type="button" disabled>
                    Banka Eksperi İste
                  </Button>
                </div>
                <div className="text-muted small mt-2">
                  {propertyId
                    ? 'Saha eksper talebi oluşturulur ve Saha Kontrol listesine yönlendirilirsiniz.'
                    : 'Yeni ilanda: Önce "İlan Ekle" ile kaydedin veya bu butona tıklayıp kaydettikten sonra listeye gidebilirsiniz.'}
                </div>
              </Col>

              <Col lg={4}>
                <label htmlFor="eksper-raporu" className="form-label">
                  Eksper Raporu Var mı?
                </label>
                <select id="eksper-raporu" className="form-select" {...register('valuationStatus')}>
                  <option>Hayır</option>
                  <option>Evet</option>
                </select>
              </Col>

              <Col lg={4}>
                <label htmlFor="degerleme-tutar" className="form-label">
                  Değerleme Tutarı
                </label>
                <input id="degerleme-tutar" className="form-control" {...register('valuationAmount')} />
              </Col>

              <Col lg={4} className="d-flex align-items-end text-muted small">Eksper raporunu “Resmi Belgeler” bölümünden “Eksper Raporu” türüyle yükleyin.</Col>
            </Row>
          </CardBody>
        </Card>

        <div id="listing-review" className="alert alert-info"><strong>Yayın öncesi kontrol</strong><div>{[!preview.name && 'Başlık', !preview.description && 'Açıklama', !preview.city && 'Konum', !(Number(preview.price)>0) && 'Fiyat', !imageUrls.length && 'Fotoğraflar', !ownerCustomerId && !preview.ownerName && 'Malik'].filter(Boolean).join(' · ') || 'Temel bilgiler tamam.'}</div><small>Eksik bilgileri tamamlayın; yayın seçimini kontrol ederek kaydedin.</small></div>
        <div className="mb-3 rounded">
          <Row className="justify-content-end g-2">
            <Col lg={2}>
              <Button variant="outline-primary" type="submit" className="w-100" disabled={isSubmitting || photosUploading || documentsUploading}>
                {photosUploading ? 'Fotoğraflar yükleniyor…' : isSubmitting ? 'Kaydediliyor...' : isEdit ? 'Kaydet' : 'İlan Ekle'}
              </Button>
            </Col>
            <Col lg={2}>
              <Link href={isEdit && propertyId ? `/property/details/${propertyId}` : '/property/grid'} className="btn btn-outline-secondary w-100">
                İptal
              </Link>
            </Col>
          </Row>
        </div>
      </form>
    </>
  )
}

export default PropertyAdd
