import PageTitle from '@/components/PageTitle'
import PersonelKonumView from './components/PersonelKonumView'

export const dynamic = 'force-dynamic'

export default function PersonelKonumPage() {
  return (
    <>
      <PageTitle title="Personel Konum Geçmişi" subName="Saha & Operasyon" />
      <PersonelKonumView />
    </>
  )
}
