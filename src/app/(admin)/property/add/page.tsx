import PageTitle from '@/components/PageTitle'
import { Metadata } from 'next'
import PropertyAddWrapper from './components/PropertyAddWrapper'
export const dynamic = 'force-dynamic'


export const metadata: Metadata = { title: 'Mülk Ekle' }

const PropertyAddPage = () => {
  return (
    <>
      <PageTitle title="Mülk Ekle" subName="Real Estate" />
      <PropertyAddWrapper />
    </>
  )
}

export default PropertyAddPage
