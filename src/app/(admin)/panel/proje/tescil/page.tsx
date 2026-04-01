import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../../ruhsat/proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function ProjeTescilPage() {
  return (
    <>
      <PageTitle title="Kat İrtifakı & Tescil" subName="Proje & İnşaat" />
      <RuhsatProjeView preset={{ mode: 'REGISTRY', tab: 'COMPLETED' }} />
    </>
  )
}
