import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../../ruhsat/proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function ProjeRuhsatPage() {
  return (
    <>
      <PageTitle title="Ruhsat & İskan Takibi" subName="Proje & İnşaat" />
      <RuhsatProjeView preset={{ mode: 'LICENSE', tab: 'ACTIVE', status: 'NOTARY' }} />
    </>
  )
}
