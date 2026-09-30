import { serverRecordScope } from '@/lib/server-record-scope'
import AddCustomer from '../add/components/AddCustomer'
import { CustomerAddPreviewProvider } from '../add/context/CustomerAddPreviewContext'
import PageTitle from '@/components/PageTitle'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardBody, Col, Row } from 'react-bootstrap'
import CustomerDetailContent from './components/CustomerDetailContent'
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
  const customer = await prisma.customer.findFirst({ where: { id, ...(!scope.all ? { advisorId: scope.id } : {}) } })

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
  return (
    <>
      <PageTitle subName="Müşteriler" title="Müşteri profili" />
      <Row>
        <Col xs={12}>
          <CustomerDetailContent customer={customer} section={section} editor={section === 'edit' ? (
            <CustomerAddPreviewProvider>
              <AddCustomer key={customer.id} editId={customer.id} initialData={customer} returnUrl={`/customers/details?id=${customer.id}`} />
            </CustomerAddPreviewProvider>
          ) : undefined} />
        </Col>
      </Row>
    </>
  )
}
