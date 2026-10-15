import { prisma } from '@/lib/db'
import { serverRecordScope } from '@/lib/server-record-scope'
import { notFound } from 'next/navigation'
import PageTitle from '@/components/PageTitle'
import AfterSalesDetailView from './components/AfterSalesDetailView'

export const dynamic = 'force-dynamic'

const AfterSalesDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const afterSalesDelegate = (prisma as unknown as { afterSalesSupport?: { findUnique: Function } }).afterSalesSupport
  if (!afterSalesDelegate) notFound()
  const { id } = await params
  const scope = await serverRecordScope()
  const record = await (afterSalesDelegate as unknown as { findFirst: Function }).findFirst({
    where: { id, customer: scope.customers },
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

  if (!record) notFound()

  return (
    <>
      <PageTitle title="Satış Destek Detay" subName="CRM" />
      <AfterSalesDetailView record={record} />
    </>
  )
}

export default AfterSalesDetailPage

