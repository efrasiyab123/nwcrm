import PageTitle from '@/components/PageTitle'
import OzelValuationView from './components/OzelValuationView'

export const dynamic = 'force-dynamic'

export default function OzelDegerlemePage() {
  return (
    <>
      <PageTitle title="Özel Taşınmaz Değerleme Talep" subName="Ekspertiz" />
      <OzelValuationView />
    </>
  )
}
