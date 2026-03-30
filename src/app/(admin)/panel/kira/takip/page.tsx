import PageTitle from '@/components/PageTitle'
import KiraTakipView from './components/KiraTakipView'

export const dynamic = 'force-dynamic'

export default function KiraTakipPage() {
  return (
    <>
      <PageTitle title="Kiralama Takip İşlemleri" subName="Kira Takip" />
      <KiraTakipView />
    </>
  )
}
