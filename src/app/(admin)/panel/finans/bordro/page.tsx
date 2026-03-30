import PageTitle from '@/components/PageTitle'
import BordroView from './components/BordroView'

export const dynamic = 'force-dynamic'

export default function BordroPage() {
  return (
    <>
      <PageTitle title="Bordro" subName="Finans" />
      <BordroView />
    </>
  )
}
