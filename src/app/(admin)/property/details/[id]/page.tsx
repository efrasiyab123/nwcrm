import Link from 'next/link'
import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import { isPrismaTimeoutError } from '@/lib/prisma-timeout'
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PropertyDetailView from '../components/PropertyDetailView'
import OwnerDetails from '../components/OwnerDetails'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  let p: { title: string } | null = null
  try {
    p = await prisma.property.findUnique({ where: { id }, select: { title: true } })
  } catch (error) {
    if (!isPrismaTimeoutError(error)) throw error
  }
  return { title: p ? `${p.title} - İlan Detayı` : 'İlan Detayı' }
}

export default async function PropertyDetailPage({ params, searchParams }: Props) {
  const { id } = await params
  const presentation = (await searchParams).view !== 'internal'
  let property: any = null
  let hasDbTimeout = false
  try {
    property = await prisma.property.findUnique({
      where: { id },
      include: {
        images: { orderBy: { id: 'asc' } },
        documents: true,
        features: true,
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
        <PageTitle title="İlan Detayı" subName="Emlak - İlan Detayı" />
        <div className="alert alert-warning" role="alert">
          Veritabani baglantisi zaman asimina ugradi. Lutfen baglantiyi kontrol edip sayfayi yenileyin.
        </div>
      </>
    )
  }
  if (!property) notFound()

  const latestInspection = property.fieldInspections?.[0] ?? null
  let lienAlert: any = { _count: { _all: 0 }, _sum: { remainingAmount: null } }
  let blockingCount = 0
  try {
    const [aggregateRes, countRes] = await Promise.all([
      prisma.enforcementLien.aggregate({
        where: { propertyId: id, lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] } },
        _count: { _all: true },
        _sum: { remainingAmount: true },
      }),
      prisma.enforcementLien.count({
        where: { propertyId: id, lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] }, isBlockingSale: true },
      }),
    ])
    lienAlert = aggregateRes
    blockingCount = countRes
  } catch (error) {
    if (!isPrismaTimeoutError(error)) throw error
  }

  return (
    <>
      <PageTitle title={property.title} subName="Emlak - İlan Detayı" />
      <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
        <span className="text-muted">
          {presentation ? 'Sunum modu · Mülk sahibi, iç notlar ve finans bilgileri gizli.' : 'Personel görünümü · Özel bilgiler gösteriliyor.'}
        </span>
        <Link
          prefetch={false}
          className="btn btn-outline-primary flex-shrink-0"
          href={`/property/details/${id}${presentation ? '?view=internal' : ''}`}>
          {presentation ? 'Tüm bilgileri göster' : 'Sunum moduna geç'}
        </Link>
      </div>
      <div className="row">
        <PropertyDetailView
          property={property}
          presentation={presentation}
          latestInspection={latestInspection}
          lienAlert={{
            activeCount: lienAlert._count._all,
            remainingAmount: Number(lienAlert._sum.remainingAmount || 0),
            blockingCount,
          }}
        />
        {!presentation && <OwnerDetails property={property} />}
      </div>
    </>
  )
}
