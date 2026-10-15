import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import BulkAssignView from './components/BulkAssignView'

export const metadata: Metadata = { title: 'Toplu atama' }

export default function BulkAssignPage() {
  return (
    <>
      <PageTitle subName="Müşteriler" title="Toplu danışman atama ve temizlik" />
      <BulkAssignView />
    </>
  )
}
