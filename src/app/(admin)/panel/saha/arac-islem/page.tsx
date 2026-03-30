import PageTitle from '@/components/PageTitle'
import VehicleHandoverView from './components/VehicleHandoverView'

export const dynamic = 'force-dynamic'

export default function AracIslemPage() {
  return (
    <>
      <PageTitle title="Araç Al / Teslim Et" subName="Saha & Operasyon" />
      <VehicleHandoverView />
    </>
  )
}
