import PageTitle from '@/components/PageTitle'
import KontratlarView from './components/KontratlarView'

export const dynamic = 'force-dynamic'

export default function KontratlarPage() {
  return (
    <>
      <PageTitle title="Kiralama Sözleşmeleri Modülü" subName="Kira Takip" />
      <KontratlarView />
    </>
  )
}
