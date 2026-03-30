import PageTitle from '@/components/PageTitle'
import CustomerAddCard from './components/CustomerAddCard'
import AddCustomer from './components/AddCustomer'
import { CustomerAddPreviewProvider } from './context/CustomerAddPreviewContext'
import { Button, Col, Row } from 'react-bootstrap'
import Link from 'next/link'
import { Metadata } from 'next'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Yeni Müşteri' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const CustomerAddPage = async ({ searchParams }: Props) => {
  const params = await searchParams
  const editId = typeof params?.edit === 'string' ? params.edit.trim() : null
  let initialData = null
  let loadError = false

  if (editId) {
    try {
      initialData = await prisma.customer.findUnique({ where: { id: editId } })
    } catch (error) {
      // Prevent hard server crash on transient DB/network issues.
      console.error('Customer edit preload failed:', error)
      loadError = true
    }
  }

  return (
    <>
      <PageTitle title="Müşteriler" subName="Firma: New World Emlak" />
      <div className="d-flex justify-content-end gap-2 mb-3 flex-wrap">
        <Button variant="primary" as={Link} href="/customers/add">
          Yeni Müşteri
        </Button>
        <Button variant="outline-secondary" as={Link} href="/customers/list-view">
          Çöp Kutusu
        </Button>
        <Button variant="outline-secondary" as={Link} href="/customers/list-view">
          Listeye dön
        </Button>
      </div>
      <CustomerAddPreviewProvider>
        <Row>
          <CustomerAddCard />
          <Col xl={9} lg={12}>
            <AddCustomer editId={editId} initialData={initialData} loadError={loadError} />
          </Col>
        </Row>
      </CustomerAddPreviewProvider>
    </>
  )
}

export default CustomerAddPage
