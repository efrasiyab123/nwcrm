import PageTitle from '@/components/PageTitle'
import PropertySaleView from './components/PropertySaleView'

export const dynamic = 'force-dynamic'

export default function BelediyeFaturaPage() {
  return (
    <>
      <PageTitle title="Taşınmaz Satış Fatura İşlemleri" subName="Belediye & Vergi" />
      <PropertySaleView />
    </>
  )
}
