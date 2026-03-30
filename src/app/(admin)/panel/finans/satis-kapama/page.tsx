import PageTitle from '@/components/PageTitle'
import SatisKapamaView from './components/SatisKapamaView'

export const dynamic = 'force-dynamic'

export default function SatisKapamaPage() {
  return (
    <>
      <PageTitle title="Satış Kapama & Prim" subName="Finans" />
      <SatisKapamaView />
    </>
  )
}
