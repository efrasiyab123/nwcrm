import PageTitle from '@/components/PageTitle'
import InsaatListView from './components/InsaatListView'

export const dynamic = 'force-dynamic'

export default function RuhsatInsaatPage() {
  return (
    <>
      <PageTitle title="Ruhsat" subName="İnşaat" />
      <InsaatListView />
    </>
  )
}
