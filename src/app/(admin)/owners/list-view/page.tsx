import { serverRecordScope } from '@/lib/server-record-scope'
import { prisma } from '@/lib/db'
import OwnerListTable from './components/OwnerListTable'

export const dynamic = 'force-dynamic'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const OwnersListPage = async ({ searchParams }: { searchParams: SearchParams }) => {
  const params = await searchParams
  const adSoyad = typeof params?.adSoyad === 'string' ? params.adSoyad.trim() : ''
  const sehir = typeof params?.sehir === 'string' ? params.sehir.trim() : ''
  const durum = typeof params?.durum === 'string' ? params.durum.trim() : ''

  const scope = await serverRecordScope()
  const ownerData = await prisma.customer.findMany({
    where: {
      OR: [{ tip: 'Malik' }, { roles: { has: 'OWNER' } }],
      ...(!scope.all ? { advisorId: scope.id } : {}),
      ...(adSoyad ? { adSoyad: { contains: adSoyad, mode: 'insensitive' } } : {}),
      ...(sehir ? { sehir: { contains: sehir, mode: 'insensitive' } } : {}),
      ...(durum ? { durum } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })

  return <OwnerListTable ownerData={ownerData} />
}

export default OwnersListPage

