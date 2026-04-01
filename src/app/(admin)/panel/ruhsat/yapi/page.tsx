import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function RuhsatYapiPage() {
  return (
    <>
      <PageTitle title="Yapı Ruhsatı" subName="Ruhsat İşlemleri" />
      <RuhsatProjeView preset={{ mode: 'LICENSE', tab: 'ACTIVE', status: 'DRAFT' }} />
    </>
  )
}
