import PageTitle from '@/components/PageTitle'
import CustomerPropertyOffers from '@/components/crm/CustomerPropertyOffers'
export const metadata = { title: 'Müşterilerin sunduğu mülkler' }
export default function PropertyOffersPage() {
  return (
    <>
      <PageTitle title="Müşterilerin sunduğu mülkler" subName="CRM" />
      <CustomerPropertyOffers />
    </>
  )
}
