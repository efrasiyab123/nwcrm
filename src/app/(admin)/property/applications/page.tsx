import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import { serverRecordScope } from '@/lib/server-record-scope'
import PropertyApplicationsView from './components/PropertyApplicationsView'

export const dynamic = 'force-dynamic'

const PropertyApplicationsPage = async () => {
  const scope = await serverRecordScope()
  const records = await prisma.customer.findMany({
    where: {
      AND: [scope.customers],
      OR: [{ tip: 'WebTalep' }, { kaynak: 'Web Sitesi Talebi' }],
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: {
      id: true,
      adSoyad: true,
      telefon: true,
      email: true,
      sehir: true,
      ilce: true,
      createdAt: true,
      ozelNot: true,
      talepler: true,
    },
  })

  return (
    <>
      <PageTitle title="Talepler / Başvurular" subName="İlan İşlemleri" />
      <PropertyApplicationsView initialData={records.map(record => ({ ...record, createdAt: record.createdAt.toISOString() }))} />
    </>
  )
}

export default PropertyApplicationsPage
