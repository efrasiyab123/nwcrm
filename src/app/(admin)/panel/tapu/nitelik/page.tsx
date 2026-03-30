import PageTitle from '@/components/PageTitle'
import NitelikView from './components/NitelikView'

export const dynamic = 'force-dynamic'

export default function NitelikDegisiklikPage() {
  return (
    <>
      <PageTitle title="Taşınmaz Nitelik Değişikliği İşlemleri" subName="Tapu Takip" />
      <NitelikView />
    </>
  )
}
