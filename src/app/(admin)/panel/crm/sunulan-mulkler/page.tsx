import { Suspense } from 'react'
import PageTitle from '@/components/PageTitle'
import OffersAndDemands from '@/components/crm/OffersAndDemands'
export const metadata = { title: 'Müşterilerin sunduğu ve aradığı mülkler' }
export default function PropertyOffersPage() {
  return (
    <>
      <PageTitle title="Müşterilerin sunduğu ve aradığı mülkler" subName="CRM" />
      <Suspense fallback={null}>
        <OffersAndDemands />
      </Suspense>
    </>
  )
}
