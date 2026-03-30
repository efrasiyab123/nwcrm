import PageTitle from '@/components/PageTitle'
import { Row } from 'react-bootstrap'
import PropertiesData from './components/PropertiesData'
import PropertiesFilter from './components/PropertiesFilter'
import { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'İlanlar (Grid)' }

type FilterMode = 'all' | 'sale' | 'rent' | 'sold'

type Props = {
  searchParams: Promise<{ filter?: string; city?: string; district?: string; minPrice?: string; maxPrice?: string }>
}

const PropertyGridPage = async ({ searchParams }: Props) => {
  const sp = await searchParams
  const rawFilter = (sp?.filter || '').toLowerCase()
  const filter: FilterMode = ['all', 'sale', 'rent', 'sold'].includes(rawFilter) ? (rawFilter as FilterMode) : 'all'
  const city = (sp?.city || '').trim()
  const district = (sp?.district || '').trim()
  const minPrice = Number((sp?.minPrice || '').replace(/\D/g, ''))
  const maxPrice = Number((sp?.maxPrice || '').replace(/\D/g, ''))

  return (
    <>
      <PageTitle title="İlanlar (Grid)" subName="Emlak" />
      <Row>
        <PropertiesFilter />
        <PropertiesData
          filter={filter}
          city={city || undefined}
          district={district || undefined}
          minPrice={Number.isFinite(minPrice) && minPrice > 0 ? minPrice : undefined}
          maxPrice={Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : undefined}
        />
      </Row>
    </>
  )
}

export default PropertyGridPage
