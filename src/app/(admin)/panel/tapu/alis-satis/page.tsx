import PageTitle from '@/components/PageTitle'
import TapuView from './components/TapuView'

export const dynamic = 'force-dynamic'

export default function TapuAlisSatisPage() {
  return (
    <>
      <PageTitle title="Taşınmaz Alış / Satış Takibi" subName="Tapu Takip" />
      <TapuView />
    </>
  )
}
