import PageTitle from '@/components/PageTitle'
import PropertyList from './components/PropertyList'
import PropertyStat from './components/PropertyStat'
import { Metadata } from 'next'
export const dynamic = 'force-dynamic'


export const metadata: Metadata = { title: 'İlan Listesi' }

type FilterMode = 'all' | 'sale' | 'rent' | 'sold'

type Props = {
  searchParams: Promise<{ filter?: string }>
}

const PropertyListPage = async ({ searchParams }: Props) => {
  const sp = await searchParams
  const rawFilter = (sp?.filter || '').toLowerCase()
  const filter: FilterMode = ['all', 'sale', 'rent', 'sold'].includes(rawFilter) ? (rawFilter as FilterMode) : 'all'

  return (
    <>
      <PageTitle title="İlan Listesi" subName="Emlak" />
      <PropertyStat />
      <PropertyList filter={filter} />
    </>
  )
}

export default PropertyListPage
