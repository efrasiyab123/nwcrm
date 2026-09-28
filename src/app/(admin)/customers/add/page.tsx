import { redirect } from 'next/navigation'
import PageTitle from '@/components/PageTitle'
import AddCustomer from './components/AddCustomer'
import { CustomerAddPreviewProvider } from './context/CustomerAddPreviewContext'
import { Col, Row } from 'react-bootstrap'
import Link from 'next/link'
import { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Yeni Müşteri' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const CustomerAddPage = async ({ searchParams }: Props) => {
  const params = await searchParams
  const editId = typeof params?.edit === 'string' ? params.edit.trim() : null
  if (editId) redirect(`/customers/details?id=${encodeURIComponent(editId)}&section=edit`)

  return (
    <>
      <PageTitle title="Müşteriler" subName="Firma: New World Emlak" />
      <div className="d-flex justify-content-end gap-2 mb-3 flex-wrap">
        <Link className="btn btn-primary" href="/customers/add">
          Yeni Müşteri
        </Link>
        <Link className="btn btn-outline-secondary" href="/customers/list-view">
          Listeye dön
        </Link>
      </div>
      <CustomerAddPreviewProvider>
        <Row>
          
          <Col xs={12}>
            <AddCustomer  />
          </Col>
        </Row>
      </CustomerAddPreviewProvider>
    </>
  )
}

export default CustomerAddPage
