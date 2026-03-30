import PageTitle from '@/components/PageTitle'
import BankaValuationView from './components/BankaValuationView'

export const dynamic = 'force-dynamic'

export default function BankaEkspertizPage() {
  return (
    <>
      <PageTitle title="Taşınmaz Değerleme Durumu (Banka Ekspertiz)" subName="Ekspertiz" />
      <BankaValuationView />
    </>
  )
}
