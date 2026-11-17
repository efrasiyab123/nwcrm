import PageTitle from '@/components/PageTitle'
import { serverAccess } from '@/lib/server-record-scope'
import { canChangeProperty } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { isPrismaTimeoutError } from '@/lib/prisma-timeout'
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PropertyEditWrapper from '../components/PropertyEditWrapper'
import type { PropertyForForm } from '../../add/components/PropertyAdd'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  let p: { title: string } | null = null
  try {
    p = await prisma.property.findUnique({ where: { id }, select: { title: true } })
  } catch (error) {
    if (!isPrismaTimeoutError(error)) throw error
  }
  return { title: p ? `${p.title} - Düzenle` : 'İlan Düzenle' }
}

export default async function PropertyEditPage({ params }: Props) {
  const { id } = await params
  let property: any = null
  let hasDbTimeout = false
  try {
    property = await prisma.property.findUnique({
      where: { id },
      include: {
        images: { orderBy: { id: 'asc' } },
        documents: true,
        fieldInspections: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            debtFlag: true,
            lienFlag: true,
            riskLevel: true,
            riskScore: true,
            totalIssuesCount: true,
            publicReport: { select: { publicSlug: true } },
          },
        },
      },
    })
  } catch (error) {
    if (isPrismaTimeoutError(error)) {
      hasDbTimeout = true
    } else {
      throw error
    }
  }
  if (hasDbTimeout) {
    return (
      <>
        <PageTitle title="İlan Düzenle" subName="Emlak" />
        <div className="alert alert-warning" role="alert">
          Veritabanı bağlantısı zaman aşımına uğradı. Lütfen bağlantıyı kontrol edip sayfayı yenileyin.
        </div>
      </>
    )
  }
  if (!property) notFound()
  if (!canChangeProperty(await serverAccess(), property)) {
    return <div className="alert alert-warning">İlanı yalnızca yükleyen kişi veya yönetici düzenleyebilir.</div>
  }

  const latestInspection = property.fieldInspections?.[0] ?? null

  const forForm: PropertyForForm = {
    id: property.id,
    title: property.title,
    description: property.description,
    agentComment: property.agentComment,
    publishOnWebsite: property.publishOnWebsite,
    zipCode: property.zipCode,
    type: property.type,
    propertyType: property.propertyType,
    status: property.status,
    price: property.price,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    sqftGross: property.sqftGross,
    sqftNet: property.sqftNet,
    rooms: property.rooms,
    documents: (property.documents ?? []).map((d: { title: string; url: string }) => ({ title: d.title, url: d.url })),
    floor: property.floor,
    buildingAge: property.buildingAge,
    totalFloors: property.totalFloors,
    heating: property.heating,
    facade: property.facade,
    country: property.country,
    city: property.city,
    district: property.district,
    neighborhood: property.neighborhood,
    address: property.address,
    latitude: property.latitude,
    longitude: property.longitude,
    ownerCustomerId: property.ownerCustomerId,
    ownerName: property.ownerName,
    ownerPhone: property.ownerPhone,
    ownerEmail: property.ownerEmail,
    deedStatus: property.deedStatus,
    legalNotes: property.legalNotes,
    commissionRate: property.commissionRate,
    commissionAmount: property.commissionAmount,
    financialNote: property.financialNote,
    currency: property.currency,
    mainimage: property.mainimage,
    promoVideo: property.promoVideo,
    extra: property.extra as Record<string, unknown> | null,
    images: property.images,
  }

  return (
    <>
      <PageTitle title="İlan Düzenle" subName="Emlak" />
      <PropertyEditWrapper property={forForm} latestInspection={latestInspection} />
    </>
  )
}
