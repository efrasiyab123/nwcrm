import { serverRecordScope } from '@/lib/server-record-scope'
import AddCustomer from '../add/components/AddCustomer'
import { CustomerAddPreviewProvider } from '../add/context/CustomerAddPreviewContext'
import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardBody, Col, Row } from 'react-bootstrap'
import CustomerDetailContent from './components/CustomerDetailContent'
import CustomerProfileHub, { type HubListing, type HubOffer, type HubTalep, type HubTask } from './components/CustomerProfileHub'
import { listingKindLabel, propertyTypeLabel } from '@/lib/property-taxonomy'
import type { TimelineEntry } from '../add/types/talep'
import { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Müşteri Detayı' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function CustomerDetailsPage({ searchParams }: Props) {
  const params = await searchParams
  const id = typeof params?.id === 'string' ? params.id.trim() : null

  if (!id) {
    return (
      <>
        <PageTitle subName="Müşteriler" title="Müşteri Detayı" />
        <Card className="border-0 shadow-sm">
          <CardBody className="py-5 text-center">
            <p className="text-muted mb-3">Görüntülenecek müşteri seçilmedi.</p>
            <Link href="/customers/list-view" className="btn btn-primary">
              Müşteri listesine git
            </Link>
          </CardBody>
        </Card>
      </>
    )
  }

  const scope = await serverRecordScope()
  const customer = await prisma.customer.findFirst({ where: { AND: [{ id }, scope.customers] } })

  if (!customer) {
    return (
      <>
        <PageTitle subName="Müşteriler" title="Müşteri Detayı" />
        <Card className="border-0 shadow-sm">
          <CardBody className="py-5 text-center">
            <p className="text-muted mb-3">Müşteri bulunamadı.</p>
            <Link href="/customers/list-view" className="btn btn-primary">
              Listeye dön
            </Link>
          </CardBody>
        </Card>
      </>
    )
  }

  const section = typeof params.section === 'string' && ['edit', 'offers', 'tracking', 'preferences'].includes(params.section) ? params.section : 'profile'
  const opening = typeof params.ac === 'string' && ['talep', 'mulk', 'takas'].includes(params.ac) ? (params.ac as 'talep' | 'mulk' | 'takas') : undefined
  const hub = section === 'profile' ? await profileHub(customer, opening) : undefined
  return (
    <>
      <PageTitle subName="Müşteriler" title="Müşteri profili" />
      <Row>
        <Col xs={12}>
          <CustomerDetailContent customer={customer} section={section} hub={hub} editor={section === 'edit' ? (
            <CustomerAddPreviewProvider>
              <AddCustomer key={customer.id} editId={customer.id} initialData={customer} returnUrl={`/customers/details?id=${customer.id}`} />
            </CustomerAddPreviewProvider>
          ) : undefined} />
        </Col>
      </Row>
    </>
  )
}

const OPEN_TASK = (status: unknown) => status !== 'DONE' && status !== 'ARCHIVED'

/** Everyday summary for the profile: requests, offered properties, notes and open reminders. */
async function profileHub(customer: { id: string; adSoyad: string; telefon: string; talepler: unknown; timeline: unknown }, opening?: 'talep' | 'mulk' | 'takas') {
  const talepler = (Array.isArray(customer.talepler) ? customer.talepler : [])
    .filter((t): t is HubTalep => !!t && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string')
  const timeline = (Array.isArray(customer.timeline) ? customer.timeline : []) as TimelineEntry[]
  const [offers, taskRows, matches, showings, ownedListings] = await Promise.all([
    prisma.customerPropertyOffer.findMany({
      where: { customerId: customer.id, status: { not: 'ARCHIVED' } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, title: true, transactionType: true, propertyType: true, city: true, district: true, price: true, currency: true, status: true, photos: true },
    }),
    prisma.crmTask.findMany({ where: { customerId: customer.id }, select: { id: true, data: true } }),
    prisma.smartMatch.groupBy({
      by: ['talepId'],
      where: { customerId: customer.id, status: { not: 'REJECTED' }, score: { gte: 50 }, property: { deletedAt: null, status: { in: ['Active', 'Aktif'] } } },
      _count: { _all: true },
    }),
    // Empty until the showing-certificate migration is applied, instead of breaking the profile.
    prisma.showingCertificate
      .findMany({ where: { customerId: customer.id }, orderBy: { showingAt: 'desc' }, take: 10, select: { id: true, number: true, showingAt: true } })
      .catch(() => []),
    prisma.property.findMany({
      where: { ownerCustomerId: customer.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, title: true, type: true, propertyType: true, city: true, district: true, price: true, currency: true, deletedAt: true, status: true },
    }),
  ])
  const listings: HubListing[] = ownedListings.map((l) => ({
    id: l.id,
    title: l.title,
    kind: [listingKindLabel(l.type), propertyTypeLabel(l.propertyType)].filter(Boolean).join(' '),
    place: [l.district, l.city].filter(Boolean).join(', '),
    price: l.price == null ? '' : `${Number(l.price).toLocaleString('tr-TR')} ${l.currency === 'TRY' || !l.currency ? 'TL' : l.currency}`,
    archived: l.deletedAt != null || l.status === 'Sold',
  }))
  const tasks: HubTask[] = taskRows
    .map((row) => ({ id: row.id, data: (row.data || {}) as { title?: string; dueDate?: string; status?: string; taskType?: string } }))
    .filter((t) => OPEN_TASK(t.data.status))
    .map((t) => ({ id: t.id, title: t.data.title || 'Görev', dueDate: t.data.dueDate || null, taskType: t.data.taskType || '' }))
    .sort((a, b) => (a.dueDate ? Date.parse(a.dueDate) : Infinity) - (b.dueDate ? Date.parse(b.dueDate) : Infinity))
  const hubOffers: HubOffer[] = offers.map((o) => ({
    id: o.id, title: o.title, transactionType: o.transactionType, propertyType: o.propertyType, city: o.city, district: o.district,
    price: o.price == null ? null : o.price.toString(), currency: o.currency, status: o.status as HubOffer['status'], photo: o.photos[0] || null,
  }))
  return (
    <CustomerProfileHub
      customerId={customer.id}
      customerName={customer.adSoyad}
      customerPhone={customer.telefon}
      talepler={talepler}
      timeline={timeline}
      offers={hubOffers}
      listings={listings}
      tasks={tasks}
      opening={opening}
      showings={showings.map((s) => ({ id: s.id, number: s.number, showingAt: s.showingAt.toISOString() }))}
      matchCounts={Object.fromEntries(matches.map((m) => [m.talepId, m._count._all]))}
    />
  )
}
