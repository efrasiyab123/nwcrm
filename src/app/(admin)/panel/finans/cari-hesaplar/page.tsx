import PageTitle from '@/components/PageTitle'
import CariHesaplarView from './components/CariHesaplarView'

export const dynamic = 'force-dynamic'

export default function CariHesaplarPage() {
  return (
    <>
      <PageTitle title="Cari Hesaplar" subName="Finans" />
      <CariHesaplarView />
    </>
  )
}
