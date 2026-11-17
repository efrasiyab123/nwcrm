import PageTitle from '@/components/PageTitle'
import { Row } from 'react-bootstrap'
import { Suspense } from 'react'
import PropertiesData from './components/PropertiesData'
import PropertiesFilter from './components/PropertiesFilter'
import { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Fotoğraflı İlanlar' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const PropertyGridPage = async ({ searchParams }: Props) => {
  const raw = (await searchParams) ?? {}
  return (
    <>
      <PageTitle title="Fotoğraflı İlanlar" subName="Emlak" />
      <Row>
        <Suspense fallback={null}>
          <PropertiesFilter basePath="/property/grid" />
        </Suspense>
        <PropertiesData raw={raw} />
      </Row>
    </>
  )
}

export default PropertyGridPage
