import type { Metadata } from 'next'
import PageTitle from '@/components/PageTitle'
import AgendaView from './components/AgendaView'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Ajanda' }

const AgendaPage = () => {
  return (
    <>
      <PageTitle title="Ajanda" subName="Yönetim" />
      <AgendaView />
    </>
  )
}

export default AgendaPage
