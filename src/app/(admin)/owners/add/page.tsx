import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import { serverRecordScope } from '@/lib/server-record-scope'
import AddOwner from './components/AddOwner'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Yeni Malik' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const OwnerAddPage = async ({ searchParams }: Props) => {
  const params = await searchParams
  const editId = typeof params?.edit === 'string' ? params.edit.trim() : null

  const initialData = editId
    ? await prisma.customer.findFirst({ where: { AND: [{ id: editId, tip: 'Malik' }, (await serverRecordScope()).customers] } })
    : null

  const properties = await prisma.property.findMany({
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
      propertyType: true,
      type: true,
    },
  })

  return (
    <>
      <PageTitle title="Malikler" subName="Mülk Eşleme" />
      <AddOwner initialData={initialData} properties={properties} />
    </>
  )
}

export default OwnerAddPage

