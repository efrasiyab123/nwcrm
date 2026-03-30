import PageTitle from '@/components/PageTitle'
import MirasIntikalView from './components/MirasIntikalView'

export const dynamic = 'force-dynamic'

export default function MirasIntikalPage() {
  return (
    <>
      <PageTitle title="Miras İntikal İşlemleri" subName="Tapu Takip" />
      <MirasIntikalView />
    </>
  )
}
