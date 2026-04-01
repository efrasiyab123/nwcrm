import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../../ruhsat/proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function ProjeDevamEdenPage() {
  return (
    <>
      <PageTitle title="Devam Eden Projeler" subName="Proje & İnşaat" />
      <RuhsatProjeView preset={{ mode: 'ONGOING', tab: 'ACTIVE' }} />
    </>
  )
}
