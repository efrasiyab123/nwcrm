import PageTitle from '@/components/PageTitle'
import SozlesmelerView from './components/SozlesmelerView'

export const dynamic = 'force-dynamic'

export default function SozlesmelerPage() {
  return (
    <>
      <PageTitle title="Sözleşmeler" subName="Finans" />
      <SozlesmelerView />
    </>
  )
}
