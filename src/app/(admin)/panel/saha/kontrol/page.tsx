import PageTitle from '@/components/PageTitle'
import FieldInspectionListView from './components/FieldInspectionListView'

export const dynamic = 'force-dynamic'

export default function SahaKontrolPage() {
  return (
    <>
      <PageTitle title="Saha Kontrol (Ekspertiz)" subName="Saha & Operasyon" />
      <FieldInspectionListView />
    </>
  )
}
