import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import OfficesView from './components/OfficesView'

export const metadata: Metadata = { title: 'Ofisler' }

export default function OfficesPage() {
  return (
    <>
      <PageTitle subName="Yönetim" title="Ofisler" />
      <OfficesView />
    </>
  )
}
