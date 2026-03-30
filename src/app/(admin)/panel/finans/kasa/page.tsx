import PageTitle from '@/components/PageTitle'
import KasaView from './components/KasaView'

export const dynamic = 'force-dynamic'

export default function KasaPage() {
  return (
    <>
      <PageTitle title="Gelir / Gider (Kasa)" subName="Finans" />
      <KasaView />
    </>
  )
}
