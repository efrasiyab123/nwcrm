import PageTitle from '@/components/PageTitle'
import HakedisView from './components/HakedisView'

export const dynamic = 'force-dynamic'

export default function HakedisPage() {
  return (
    <>
      <PageTitle title="Personel Hakedişleri" subName="Finans" />
      <HakedisView />
    </>
  )
}
