import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import NetworkDemandsView from './components/NetworkDemandsView'

export const metadata: Metadata = { title: 'Ağdaki talepler' }

export default function NetworkDemandsPage() {
  return (
    <>
      <PageTitle subName="Müşteriler" title="Ağdaki talepler" />
      <NetworkDemandsView />
    </>
  )
}
