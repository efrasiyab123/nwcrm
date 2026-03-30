import PageTitle from '@/components/PageTitle'
import KadastroView from './components/KadastroView'

export const dynamic = 'force-dynamic'

export default function KadastroPage() {
  return (
    <>
      <PageTitle title="Kadastro İşlemleri Modülü" subName="Tapu Takip" />
      <KadastroView />
    </>
  )
}
