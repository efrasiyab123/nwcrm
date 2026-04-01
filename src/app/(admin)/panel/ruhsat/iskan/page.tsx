import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function RuhsatIskanPage() {
  return (
    <>
      <PageTitle title="İskan (Yapı Kullanım)" subName="Ruhsat İşlemleri" />
      <RuhsatProjeView preset={{ mode: 'LICENSE', tab: 'ACTIVE', status: 'NOTARY' }} />
    </>
  )
}
