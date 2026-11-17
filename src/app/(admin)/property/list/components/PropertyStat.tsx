import Link from 'next/link'
import { prisma } from '@/lib/db'
import { serverRecordScope } from '@/lib/server-record-scope'
import type { Prisma } from '@prisma/client'
import { isPrismaTimeoutError } from '@/lib/prisma-timeout'

const PropertyStat = async () => {
  const scope = await serverRecordScope()
  const visibility: Prisma.PropertyWhereInput = scope.all ? {} : { OR: [{ portfolioAdvisorId: scope.id }, { uploadedById: scope.id }] }
  const metrics: { title: string; filter: string; note: string; where: Prisma.PropertyWhereInput }[] = [
    { title: 'Toplam portföy', filter: 'all', note: 'Arşiv dışındaki ilanlar', where: { deletedAt: null, status: { not: 'Sold' } } },
    { title: 'Satılık ilanlar', filter: 'sale', note: 'Satılık portföyün', where: { deletedAt: null, status: { not: 'Sold' }, type: { in: ['Sale', 'Satilik'] } } },
    { title: 'Kiralık ilanlar', filter: 'rent', note: 'Kiralık portföyün', where: { deletedAt: null, status: { not: 'Sold' }, type: { in: ['Rent', 'Kiralik'] } } },
    { title: 'Arşiv', filter: 'sold', note: 'Satılan ve arşivlenen ilanlar', where: { OR: [{ status: 'Sold' }, { deletedAt: { not: null } }] } },
  ]
  let counts: number[] | null = null
  try {
    counts = await Promise.all(metrics.map(metric => prisma.property.count({ where: { AND: [visibility, metric.where] } })))
  } catch (error) {
    if (!isPrismaTimeoutError(error)) throw error
  }
  return <div className="crm-portfolio-metrics">
    {metrics.map((metric, index) => <Link className="crm-portfolio-metric" href={`/property/list?filter=${metric.filter}`} key={metric.filter}>
      <span>{metric.title}<span aria-hidden="true">↗</span></span>
      <strong>{counts ? counts[index].toLocaleString('tr-TR') : '—'}</strong>
      <small>{counts ? metric.note : 'Veri şu anda alınamıyor'}</small>
    </Link>)}
  </div>
}

export default PropertyStat
