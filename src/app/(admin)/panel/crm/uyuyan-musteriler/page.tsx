import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import DormantCustomersView from './components/DormantCustomersView'

export const metadata: Metadata = { title: 'Uyuyan müşteriler' }

export default function DormantCustomersPage() {
  return (
    <>
      <PageTitle subName="Müşteriler" title="Uyuyan müşteriler" />
      <DormantCustomersView />
    </>
  )
}
