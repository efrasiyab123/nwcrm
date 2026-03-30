import PageTitle from '@/components/PageTitle'
import VehicleListView from './components/VehicleListView'

export const dynamic = 'force-dynamic'

export default function AracListesiPage() {
  return (
    <>
      <PageTitle title="Araç Listesi" subName="Saha & Operasyon" />
      <VehicleListView />
    </>
  )
}
