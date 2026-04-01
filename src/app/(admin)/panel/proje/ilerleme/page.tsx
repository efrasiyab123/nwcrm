import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../../ruhsat/proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function ProjeIlerlemePage() {
  return (
    <>
      <PageTitle title="İlerleme & Şantiye" subName="Proje & İnşaat" />
      <RuhsatProjeView preset={{ mode: 'PROGRESS', tab: 'MISSING' }} />
    </>
  )
}
