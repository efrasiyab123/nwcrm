import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import { serverRecordScope } from '@/lib/server-record-scope'
import AfterSalesSupportView from './components/AfterSalesSupportView'

export const dynamic = 'force-dynamic'

const SalesSupportPage = async () => {
  const afterSalesDelegate = (prisma as unknown as { afterSalesSupport?: { findMany: Function } }).afterSalesSupport

  const scope = await serverRecordScope()
  const [customers, owners, properties, records] = await Promise.all([
    prisma.customer.findMany({
      where: { AND: [scope.customers, { tip: { not: 'Malik' } }] },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: { id: true, adSoyad: true, telefon: true, email: true },
    }),
    prisma.customer.findMany({
      where: { AND: [scope.customers, { tip: 'Malik' }] },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: { id: true, adSoyad: true, telefon: true, email: true },
    }),
    prisma.property.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 500,
      select: {
        id: true,
        title: true,
        city: true,
        district: true,
        status: true,
        price: true,
        currency: true,
        deletedAt: true,
      },
    }),
    afterSalesDelegate
      ? afterSalesDelegate.findMany({
          where: { customer: scope.customers },
          orderBy: { createdAt: 'desc' },
          take: 500,
          include: {
            customer: { select: { id: true, adSoyad: true, telefon: true, email: true } },
            owner: { select: { id: true, adSoyad: true, telefon: true, email: true } },
            property: {
              select: {
                id: true,
                title: true,
                city: true,
                district: true,
                status: true,
                price: true,
                currency: true,
                deletedAt: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ])

  return (
    <>
      <PageTitle title="Satış Sonrası Destek" subName="CRM" />
      <AfterSalesSupportView
        customers={customers}
        owners={owners}
        properties={properties}
        initialRecords={records}
      />
    </>
  )
}

export default SalesSupportPage

