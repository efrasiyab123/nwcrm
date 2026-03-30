import PageTitle from '@/components/PageTitle'
import FaturaView from './components/FaturaView'

export const dynamic = 'force-dynamic'

export default function FaturalarPage() {
  return (
    <>
      <PageTitle title="Fatura & Makbuz" subName="Finans" />
      <FaturaView />
    </>
  )
}
