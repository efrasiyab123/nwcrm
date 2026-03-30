import PageTitle from '@/components/PageTitle'
import FieldInspectionDetail from './components/FieldInspectionDetail'
import { prisma } from '@/lib/db'
import { notFound } from 'next/navigation'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export default async function SahaKontrolDetailPage({ params }: Props) {
  const { id } = await params
  const inspection = await prisma.fieldInspection.findUnique({
    where: { id },
    include: {
      property: {
        select: {
          id: true,
          title: true,
          city: true,
          district: true,
          neighborhood: true,
          address: true,
          status: true,
          latitude: true,
          longitude: true,
        },
      },
      rooms: { orderBy: { order: 'asc' } },
      checkItems: true,
      media: true,
      alerts: true,
      publicReport: { select: { publicSlug: true } },
    },
  })
  if (!inspection) notFound()

  return (
    <>
      <PageTitle
        title={`Saha Kontrol: ${inspection.property?.title ?? id}`}
        subName="Saha & Operasyon"
      />
      <FieldInspectionDetail initialInspection={JSON.parse(JSON.stringify(inspection))} />
    </>
  )
}
