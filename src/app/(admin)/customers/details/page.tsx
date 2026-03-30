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

  const customer = await prisma.customer.findUnique({ where: { id } })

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

  return (
    <>
      <PageTitle subName="Müşteriler" title={customer.adSoyad} />
      <Row>
        <Col xs={12}>
          <CustomerDetailContent customer={customer} />
        </Col>
      </Row>
    </>
  )
}
