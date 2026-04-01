import PageTitle from '@/components/PageTitle'
import RuhsatProjeView from '../proje/components/RuhsatProjeView'

export const dynamic = 'force-dynamic'

export default function RuhsatKatIrtifakPage() {
  return (
    <>
      <PageTitle title="Kat İrtifak & Tescil" subName="Ruhsat İşlemleri" />
      <RuhsatProjeView preset={{ mode: 'REGISTRY', tab: 'COMPLETED', contractType: 'KAT_KARSILIGI' }} />
    </>
  )
}
