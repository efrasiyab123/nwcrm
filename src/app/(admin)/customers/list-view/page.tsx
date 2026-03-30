import { prisma } from '@/lib/db'
import { Suspense } from 'react'
import CustomerListFilters from './components/CustomerListFilters'
import CustomerListTable from './components/CustomerListTable'
import { buildWhere } from './lib/buildWhere'

export const dynamic = 'force-dynamic'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const CustomersListPage = async ({ searchParams }: { searchParams: SearchParams }) => {
  const params = await searchParams
  const where = buildWhere(params ?? {})

  const customerData = await prisma.customer.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 500,
  })

  const serialized = customerData.map((c) => ({
    ...c,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }))

  return (
    <>
      <Suspense fallback={<div className="placeholder-glow"><div className="placeholder col-12 rounded" style={{ height: 120 }} /></div>}>
        <CustomerListFilters />
      </Suspense>
      <CustomerListTable customerData={serialized} />
    </>
  )
}

export default CustomersListPage
