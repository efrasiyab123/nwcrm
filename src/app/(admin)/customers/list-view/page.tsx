import { serverRecordScope } from '@/lib/server-record-scope'
import { prisma } from '@/lib/db'
import { applyCustomerSearch } from '@/lib/customer-search-where'
import { Suspense } from 'react'
import CustomerListFilters from './components/CustomerListFilters'
import CustomerListTable from './components/CustomerListTable'
import { buildWhere } from './lib/buildWhere'

export const dynamic = 'force-dynamic'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const DEFAULT_PAGE_SIZE = 50
const MAX_PAGE_SIZE = 200

function parsePositiveInt(value: string | string[] | undefined, fallback: number): number {
  const raw = Array.isArray(value) ? value[0] : value
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 1) return fallback
  return Math.floor(n)
}

const CustomersListPage = async ({ searchParams }: { searchParams: SearchParams }) => {
  const params = await searchParams
  const scope = await serverRecordScope()
  const where = await applyCustomerSearch(prisma, { AND: [buildWhere(params ?? {}), scope.customers] }, params.q)

  const pageSize = Math.min(parsePositiveInt(params?.pageSize, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE)
  const requestedPage = parsePositiveInt(params?.page, 1)

  const totalCount = await prisma.customer.count({ where })
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const page = Math.min(requestedPage, totalPages)
  const skip = (page - 1) * pageSize

  const customerData = await prisma.customer.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip,
    take: pageSize,
    include: { _count: { select: { ownedProperties: true, propertyOffers: true } } },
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
      <CustomerListTable
        customerData={serialized}
        pagination={{
          page,
          pageSize,
          totalCount,
          totalPages,
        }}
      />
    </>
  )
}

export default CustomersListPage
