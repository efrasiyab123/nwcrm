import PageTitle from '@/components/PageTitle'
import PropertyList from './components/PropertyList'
import PropertyStat from './components/PropertyStat'
import PropertiesFilter from '../grid/components/PropertiesFilter'
import { Row } from 'react-bootstrap'
import { Suspense } from 'react'
import { Metadata } from 'next'
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'İlan Listesi' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const PropertyListPage = async ({ searchParams }: Props) => {
  const raw = (await searchParams) ?? {}
  return (
    <>
      <PageTitle title="İlan Listesi" subName="Emlak" />
      <PropertyStat />
      <Row>
        <Suspense fallback={null}>
          <PropertiesFilter basePath="/property/list" />
        </Suspense>
      </Row>
      <PropertyList raw={raw} />
    </>
  )
}

export default PropertyListPage
